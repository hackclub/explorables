import { randomBytes } from 'node:crypto';
import { and, eq, type SQL, sql } from 'drizzle-orm';
import { type ProjectValues, STARTER_TAGS } from '#lib/project-form.ts';
import { dev } from '$app/env';
import { SLACK_BOT_TOKEN, SLACK_COMMENTS_CHANNEL } from '$app/env/private';
import { findSubmission } from './airtable.ts';
import { postThread, removeThread } from './comments.ts';
import { db } from './db/index.ts';
import { favorites, likes, projectAuthors, projects, type Ship, type SlackMessageRef, ships } from './db/schema.ts';
import { tokensOf } from './prizes.ts';
import { newPublicId } from './public-id.ts';
import { SlackError, slack } from './slack.ts';
import { IMAGE_TYPES, type ImageType, objectUrl, putObject, slackImageKey, toJpeg } from './storage.ts';
import { VIEW_COUNT } from './views.ts';

export type Author = { id: string; username: string; slackId: string | null };
export type ProjectCard = {
	id: number;
	publicId: string;
	title: string;
	thumbnailUrl: string | null;
	authors: Author[];
	exampleBy: string | null;
	approved: boolean;
};

type CardRow = {
	id: number;
	public_id: string;
	title: string;
	thumbnail_key: string | null;
	authors: Author[] | null;
	example_by: string | null;
	approved: boolean;
};

const toCard = (row: CardRow): ProjectCard => ({
	id: row.id,
	publicId: row.public_id,
	title: row.title,
	thumbnailUrl: row.thumbnail_key ? objectUrl(row.thumbnail_key) : null,
	authors: row.authors ?? [],
	exampleBy: row.example_by,
	approved: row.approved
});

export const AUTHORS = sql`(
	select json_agg(json_build_object('id', u.id, 'username', u.username, 'slackId', u.slack_id) order by u.id = p.created_by desc, pa.position, pa.created_at)
	from project_authors pa join users u on u.id = pa.user_id
	where pa.project_id = p.id
)`;
const SCORE = sql`(
	(select count(*) from likes l where l.project_id = p.id) + (select count(*) from favorites f where f.project_id = p.id)
)`;

async function cards(where: SQL, order: SQL, limit: number, offset = 0): Promise<ProjectCard[]> {
	const rows = await db.execute<CardRow>(sql`
		select p.id, p.public_id, p.title, p.thumbnail_key, ${AUTHORS} as authors, p.example_by, p.approved_at is not null as approved
		from projects p
		where ${where}
		order by ${order}
		limit ${limit} offset ${offset}`);
	return rows.map(toCard);
}

const APPROVED = sql`p.approved_at is not null`;

// featured ones already have their own row
export const newestProjects = (limit = 12) =>
	cards(sql`${APPROVED} and p.featured_at is null`, sql`p.approved_at desc`, limit);

export const featuredProjects = (limit = 12) =>
	cards(sql`${APPROVED} and p.featured_at is not null`, sql`p.featured_at desc`, limit);

export const topProjects = (limit = 12) =>
	cards(APPROVED, sql`${SCORE} desc, ${VIEW_COUNT} desc, p.approved_at desc`, limit);

export function searchProjects({ q, tag }: { q: string; tag: string }, limit: number, offset: number) {
	const filters = [APPROVED];
	if (q) {
		const pattern = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
		filters.push(sql`(p.title ilike ${pattern} or p.description ilike ${pattern})`);
	}
	if (tag) filters.push(sql`${tag} = any(p.tags)`);
	return cards(sql.join(filters, sql` and `), sql`p.approved_at desc`, limit, offset);
}

/** each approved example's page, by the address of the original */
export async function examplePages(): Promise<Record<string, string>> {
	const rows = await db.execute<{ play_url: string; public_id: string }>(
		sql`select p.play_url, p.public_id from projects p where ${APPROVED} and p.example_by is not null`
	);
	return Object.fromEntries(rows.map((row) => [row.play_url, row.public_id]));
}

export async function countProjects({ q, tag }: { q: string; tag: string } = { q: '', tag: '' }) {
	const filters = [APPROVED];
	if (q) {
		const pattern = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
		filters.push(sql`(p.title ilike ${pattern} or p.description ilike ${pattern})`);
	}
	if (tag) filters.push(sql`${tag} = any(p.tags)`);
	const [row] = await db.execute<{ n: number }>(
		sql`select count(*)::int as n from projects p where ${sql.join(filters, sql` and `)}`
	);
	return row.n;
}

export const draftsBy = (userId: string, limit = 2) =>
	cards(
		sql`exists (select 1 from project_authors pa where pa.project_id = p.id and pa.user_id = ${userId}) and not ${APPROVED}`,
		sql`p.created_at desc`,
		limit
	);

export const projectsBy = (userId: string, { drafts }: { drafts: boolean }) =>
	cards(
		sql`exists (select 1 from project_authors pa where pa.project_id = p.id and pa.user_id = ${userId})${drafts ? sql`` : sql` and ${APPROVED}`}`,
		sql`p.approved_at desc nulls first, p.created_at desc`,
		50
	);

export const favoritesOf = (userId: string) =>
	cards(
		sql`${APPROVED} and exists (select 1 from favorites f where f.project_id = p.id and f.user_id = ${userId})`,
		sql`(select f.created_at from favorites f where f.project_id = p.id and f.user_id = ${userId}) desc`,
		50
	);

// drizzle spreads a JS array into a tuple, so tags travel as JSON
const textArray = (values: string[]) => sql`array(select jsonb_array_elements_text(${JSON.stringify(values)}::jsonb))`;

export const similarProjects = (projectId: number, tags: string[], limit = 4) =>
	tags.length
		? cards(
				sql`${APPROVED} and p.id <> ${projectId} and p.tags && ${textArray(tags)}`,
				sql`cardinality(array(select unnest(p.tags) intersect select unnest(${textArray(tags)}))) desc, ${SCORE} desc`,
				limit
			)
		: cards(sql`${APPROVED} and p.id <> ${projectId}`, sql`${SCORE} desc, p.approved_at desc`, limit);

export async function randomProjectId(): Promise<string | null> {
	const [row] = await db.execute<{ public_id: string }>(
		sql`select public_id from projects where approved_at is not null order by random() limit 1`
	);
	return row?.public_id ?? null;
}

/** popular tags first, topped up with starter tags */
export async function tagSuggestions(count = 16) {
	const popular = (await popularTags(count)).map((t) => t.tag);
	return [...new Set([...popular, ...STARTER_TAGS])].slice(0, count);
}

export async function popularTags(limit = 24): Promise<{ tag: string; count: number }[]> {
	return [
		...(await db.execute<{ tag: string; count: number }>(sql`
			select tag, count(*)::int as count
			from projects, unnest(tags) as tag
			where approved_at is not null
			group by tag
			order by count desc, tag
			limit ${limit}`))
	];
}

type LatestShip = {
	id: number;
	decision: Ship['decision'];
	reason: string | null;
	hours: number | null;
	tokens: number | null;
	hoursSpent: number | null;
	aiDeclaration: string | null;
	comments: string | null;
	at: string;
};
const LATEST_SHIP = sql`(
	select json_build_object('id', s.id, 'decision', s.decision, 'reason', s.reason, 'hours', s.hours, 'tokens', s.tokens,
		'hoursSpent', s.hours_spent, 'aiDeclaration', s.ai_declaration, 'comments', s.comments, 'at', s.created_at)
	from ships s where s.project_id = p.id order by s.created_at desc, s.id desc limit 1)`;

export async function getProject(publicId: string, viewerId: string | null) {
	const [row] = await db.execute<{
		id: number;
		public_id: string;
		title: string;
		description: string;
		inspiration: string;
		play_url: string;
		source_url: string;
		thumbnail_key: string | null;
		embed: boolean;
		tags: string[];
		approved_at: Date | null;
		created_by: string | null;
		example_by: string | null;
		featured_at: Date | null;
		ship: LatestShip | null;
		slack_channel: string | null;
		slack_thread_ts: string | null;
		slack_error: string | null;
		created_at: Date;
		authors: Author[] | null;
		contributions: { userId: string; text: string }[] | null;
		likes: number;
		favorites: number;
		views: number;
		liked: boolean;
		favorited: boolean;
	}>(sql`
		select p.*, ${AUTHORS} as authors, ${LATEST_SHIP} as ship,
			(select json_agg(json_build_object('userId', pa.user_id, 'text', pa.contribution))
				from project_authors pa where pa.project_id = p.id and pa.contribution is not null) as contributions,
			(select count(*)::int from likes l where l.project_id = p.id) as likes,
			(select count(*)::int from favorites f where f.project_id = p.id) as favorites,
			${VIEW_COUNT} as views,
			exists (select 1 from likes l where l.project_id = p.id and l.user_id = ${viewerId}) as liked,
			exists (select 1 from favorites f where f.project_id = p.id and f.user_id = ${viewerId}) as favorited
		from projects p
		where p.public_id = ${publicId}`);
	if (!row) return null;
	return {
		id: row.id,
		publicId: row.public_id,
		title: row.title,
		description: row.description,
		inspiration: row.inspiration,
		playUrl: row.play_url,
		sourceUrl: row.source_url,
		embed: row.embed,
		thumbnailUrl: row.thumbnail_key ? objectUrl(row.thumbnail_key) : null,
		tags: row.tags,
		approvedAt: row.approved_at ? new Date(row.approved_at) : null,
		createdBy: row.created_by,
		exampleBy: row.example_by,
		featured: Boolean(row.featured_at),
		ship: row.ship,
		approved: row.ship?.decision === 'approved',
		canDeleteDraft:
			viewerId !== null &&
			row.created_by === viewerId &&
			row.approved_at === null &&
			row.example_by === null &&
			row.ship === null &&
			row.authors?.length === 1 &&
			row.authors[0]?.id === viewerId,
		slackChannel: row.slack_channel,
		slackThreadTs: row.slack_thread_ts,
		slackError: row.slack_error,
		createdAt: new Date(row.created_at),
		authors: row.authors ?? [],
		contributions: row.contributions ?? [],
		likes: row.likes,
		favorites: row.favorites,
		views: row.views,
		liked: row.liked,
		favorited: row.favorited
	};
}
export type FullProject = NonNullable<Awaited<ReturnType<typeof getProject>>>;

export const isAuthor = (project: FullProject, userId: string | undefined) =>
	Boolean(userId && project.authors.some((author) => author.id === userId));

/** teammates who haven't said what they did (nobody on a solo project) */
export const missingContributions = (project: FullProject) =>
	project.authors.length > 1
		? project.authors.filter((author) => !project.contributions.some((c) => c.userId === author.id))
		: [];

export async function setContribution(projectId: number, userId: string, text: string) {
	await db
		.update(projectAuthors)
		.set({ contribution: text })
		.where(and(eq(projectAuthors.projectId, projectId), eq(projectAuthors.userId, userId)));
}

const ADDED_AT = {
	playUrl: projects.playUrlAddedAt,
	sourceUrl: projects.sourceUrlAddedAt,
	description: projects.descriptionAddedAt,
	inspiration: projects.inspirationAddedAt
} as const;

// stamps the first time each of these is filled in
function addedAt(values: Partial<Record<keyof typeof ADDED_AT, unknown>>) {
	return Object.fromEntries(
		(Object.keys(ADDED_AT) as (keyof typeof ADDED_AT)[])
			.filter((key) => typeof values[key] === 'string' && values[key] !== '')
			.map((key) => [`${key}AddedAt`, sql`coalesce(${ADDED_AT[key]}, now())`])
	);
}

export async function createProject(userId: string, values: ProjectValues & { embed: boolean }) {
	const now = new Date();
	const stamps = Object.fromEntries(Object.keys(addedAt(values)).map((key) => [key, now]));
	return db.transaction(async (tx) => {
		const [project] = await tx
			.insert(projects)
			.values({ ...values, ...stamps, publicId: newPublicId(), createdBy: userId })
			.returning({ id: projects.id, publicId: projects.publicId });
		await tx.insert(projectAuthors).values({ projectId: project.id, userId });
		return project;
	});
}

export async function updateProject(id: number, values: Partial<ProjectValues> & { embed?: boolean }) {
	await db
		.update(projects)
		.set({ ...values, ...addedAt(values), updatedAt: new Date() })
		.where(eq(projects.id, id));
}

export async function deleteDraft(publicId: string, userId: string) {
	return db.transaction(async (tx) => {
		const [project] = await tx.execute<{ id: number }>(sql`
			select id from projects
			where public_id = ${publicId}
				and created_by = ${userId}
				and approved_at is null
				and example_by is null
			for update`);
		if (!project) return false;

		const deleted = await tx.execute<{ id: number }>(sql`
			delete from projects p
			where p.id = ${project.id}
				and exists (
					select 1 from project_authors pa
					where pa.project_id = p.id and pa.user_id = ${userId}
				)
				and not exists (
					select 1 from project_authors pa
					where pa.project_id = p.id and pa.user_id <> ${userId}
				)
				and not exists (select 1 from ships s where s.project_id = p.id)
				and not exists (select 1 from project_flags f where f.project_id = p.id)
				and not exists (select 1 from review_notes n where n.project_id = p.id)
			returning p.id`);
		return deleted.length > 0;
	});
}

/** sends a draft (or a sent-back one) for review, false if it's already waiting or public */
export async function shipProject(
	id: number,
	shippedBy: string,
	declared: { hoursSpent: number; aiDeclaration: string; comments: string | null }
) {
	return db.transaction(async (tx) => {
		const [project] = await tx.execute<{ approved_at: Date | null; has_ship: boolean; decision: string | null }>(sql`
			select p.approved_at, exists (select 1 from ships s where s.project_id = p.id) as has_ship,
				(select s.decision from ships s where s.project_id = p.id order by s.created_at desc, s.id desc limit 1) as decision
			from projects p where p.id = ${id} for update`);
		if (!project || project.approved_at || (project.has_ship && project.decision !== 'sent_back')) return false;
		await tx.insert(ships).values({ projectId: id, shippedBy, ...declared });
		return true;
	});
}

export type Review =
	| {
			decision: 'approved';
			hours: number;
			tokens: number;
			technicalFeatures: string;
			justification: string;
			deflation: string | null;
	  }
	| { decision: 'sent_back'; reason: string };

/** reviews the project's latest ship once, making it public if approved (false if it was already reviewed) */
export async function reviewShip(shipId: number, review: Review, reviewerId: string | null, origin: string) {
	const reviewed = await db.transaction(async (tx) => {
		const rows = await tx
			.update(ships)
			.set({
				decision: review.decision,
				hours: review.decision === 'approved' ? review.hours : null,
				technicalFeatures: review.decision === 'approved' ? review.technicalFeatures : null,
				justification: review.decision === 'approved' ? review.justification : null,
				deflation: review.decision === 'approved' ? review.deflation : null,
				tokens: review.decision === 'approved' ? review.tokens : null,
				reason: review.decision === 'sent_back' ? review.reason : null,
				reviewedBy: reviewerId,
				reviewedAt: new Date()
			})
			.where(
				and(
					eq(ships.id, shipId),
					sql`${ships.decision} is null`,
					sql`${ships.id} = (select s.id from ships s where s.project_id = ${ships.projectId} order by s.created_at desc, s.id desc limit 1)`
				)
			)
			.returning({ projectId: ships.projectId });
		if (rows[0] && review.decision === 'approved') {
			await tx
				.update(projects)
				.set({ approvedAt: sql`coalesce(${projects.approvedAt}, now())`, updatedAt: new Date() })
				.where(eq(projects.id, rows[0].projectId));
		}
		return rows[0];
	});
	if (reviewed && review.decision === 'approved') await postThread(reviewed.projectId, origin);
	if (reviewed && review.decision === 'sent_back')
		await tellSentBack(shipId, reviewed.projectId, review.reason, origin);
	return Boolean(reviewed);
}

const slackEscape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** dms each author the reason, never throwing. in dev they go to the comments channel instead, since the database can hold real people */
async function tellSentBack(shipId: number, projectId: number, reason: string, origin: string) {
	if (!SLACK_BOT_TOKEN || (dev && !SLACK_COMMENTS_CHANNEL)) return;
	const rows = await db
		.execute<{ title: string; public_id: string; slack_id: string; username: string }>(
			sql`
			select p.title, p.public_id, u.slack_id, u.username from projects p
			join project_authors pa on pa.project_id = p.id join users u on u.id = pa.user_id
			where p.id = ${projectId} and u.slack_id is not null`
		)
		.catch((error) => {
			console.error('finding who to tell about a send-back failed', error);
			return [];
		});
	const sent: SlackMessageRef[] = [];
	for (const row of rows) {
		const text = [
			`Your explorable *${slackEscape(row.title)}* was sent back. A note from the reviewers:`,
			...slackEscape(reason)
				.split('\n')
				.map((line) => `>${line}`),
			'',
			`Make your changes and ship it again: ${origin}/projects/${row.public_id}`
		].join('\n');
		const message = dev
			? { channel: SLACK_COMMENTS_CHANNEL, text: `DM to ${slackEscape(row.username)}:\n${text}` }
			: { channel: row.slack_id, text };
		await slack<SlackMessageRef>('chat.postMessage', { ...message, unfurl_links: false }).then(
			({ channel, ts }) => sent.push({ channel, ts }),
			(error) => console.error(`telling ${row.slack_id} their ship was sent back failed`, error)
		);
	}
	await db
		.update(ships)
		.set({ sentBackDms: sent })
		.where(eq(ships.id, shipId))
		.catch((error) => console.error('saving the send-back dms failed', error));
}

/** puts a sent-back ship back in review and deletes its dms, false if they've shipped again since */
export async function undoSendBack(shipId: number): Promise<false | { undeleted: number }> {
	const undone = await db.transaction(async (tx) => {
		const [ship] = await tx.execute<{ dms: SlackMessageRef[] | null }>(sql`
			select s.sent_back_dms as dms from ships s where s.id = ${shipId} and s.decision = 'sent_back'
				and s.id = (select l.id from ships l where l.project_id = s.project_id order by l.created_at desc, l.id desc limit 1)
			for update`);
		if (!ship) return null;
		await tx
			.update(ships)
			.set({ decision: null, reason: null, reviewedBy: null, reviewedAt: null, sentBackDms: null })
			.where(eq(ships.id, shipId));
		return ship;
	});
	if (!undone) return false;
	let undeleted = 0;
	for (const dm of undone.dms ?? []) {
		await slack('chat.delete', dm).catch((error) => {
			if (error instanceof SlackError && error.code === 'message_not_found') return;
			undeleted++;
			console.error('deleting a send-back dm failed', error);
		});
	}
	return { undeleted };
}

/** puts an approved ship back in review and takes back its tokens, returning what went wrong. the sync deletes its Airtable record */
export async function undoApproval(shipId: number): Promise<string | null> {
	let submission: Awaited<ReturnType<typeof findSubmission>>;
	try {
		submission = await findSubmission(shipId);
	} catch (error) {
		console.error('checking a submission in Airtable failed', error);
		return "Couldn't check Airtable.";
	}
	if (submission?.locked) return "It's already been sent to Unified.";
	const undone = await db.transaction(async (tx) => {
		const [ship] = await tx.execute<{ project_id: number; tokens: number | null }>(sql`
			select s.project_id, s.tokens from ships s where s.id = ${shipId} and s.decision = 'approved'
				and s.id = (select l.id from ships l where l.project_id = s.project_id order by l.created_at desc, l.id desc limit 1)
			for update`);
		if (!ship) return 'Nothing to undo.';
		const authors = await tx.execute<{ id: string }>(sql`
			select u.id from users u join project_authors pa on pa.user_id = u.id
			where pa.project_id = ${ship.project_id} order by u.id for update of u`);
		for (const { id } of authors) {
			if ((await tokensOf(id, tx)).left < (ship.tokens ?? 0)) return 'The tokens were already spent.';
		}
		await tx
			.update(ships)
			.set({
				decision: null,
				hours: null,
				technicalFeatures: null,
				justification: null,
				deflation: null,
				tokens: null,
				reviewedBy: null,
				reviewedAt: null
			})
			.where(eq(ships.id, shipId));
		await tx.execute(sql`
			update projects p set approved_at = null, updated_at = now() where p.id = ${ship.project_id} and p.example_by is null
				and not exists (select 1 from ships s where s.project_id = p.id and s.decision = 'approved')`);
		return ship;
	});
	if (typeof undone === 'string') return undone;
	return (await removeThread(undone.project_id))
		? null
		: "It's back in review, but the Slack post couldn't be deleted.";
}

export async function saveThumbnail(
	project: { id: number; publicId: string },
	bytes: Uint8Array<ArrayBuffer>,
	type: ImageType
) {
	const key = `thumbnails/${project.publicId}-${randomBytes(6).toString('hex')}.${IMAGE_TYPES[type]}`;
	await putObject(key, bytes, type);
	if (type === 'image/webp') {
		await toJpeg(bytes)
			.then((jpeg) => putObject(slackImageKey(key), jpeg, 'image/jpeg'))
			.catch((error) => console.error('making the Slack copy of a thumbnail failed', error));
	}
	await db
		.update(projects)
		.set({
			thumbnailKey: key,
			thumbnailAddedAt: sql`coalesce(${projects.thumbnailAddedAt}, now())`,
			updatedAt: new Date()
		})
		.where(eq(projects.id, project.id));
}

export async function clearThumbnail(id: number) {
	await db.update(projects).set({ thumbnailKey: null, updatedAt: new Date() }).where(eq(projects.id, id));
}

export async function setReaction(kind: 'like' | 'favorite', projectId: number, userId: string, on: boolean) {
	const table = kind === 'like' ? likes : favorites;
	if (on) await db.insert(table).values({ projectId, userId }).onConflictDoNothing();
	else await db.delete(table).where(and(eq(table.projectId, projectId), eq(table.userId, userId)));
}

type Activity = {
	kind: 'liked' | 'favorited' | 'shipped' | 'joined';
	at: Date;
	project: { publicId: string; title: string } | null;
};

export async function activityOf(userId: string, limit = 6): Promise<Activity[]> {
	const rows = await db.execute<{
		kind: Activity['kind'];
		at: Date;
		public_id: string | null;
		title: string | null;
	}>(sql`
		(select 'liked' as kind, l.created_at as at, p.public_id, p.title from likes l join projects p on p.id = l.project_id
			where l.user_id = ${userId} and p.approved_at is not null)
		union all
		(select 'favorited', f.created_at, p.public_id, p.title from favorites f join projects p on p.id = f.project_id
			where f.user_id = ${userId} and p.approved_at is not null)
		union all
		(select 'shipped', coalesce((select min(s.created_at) from ships s where s.project_id = p.id), p.approved_at), p.public_id, p.title
			from project_authors pa join projects p on p.id = pa.project_id
			where pa.user_id = ${userId} and p.approved_at is not null)
		union all
		(select 'joined', u.welcomed_at, null, null from users u where u.id = ${userId})
		order by at desc
		limit ${limit}`);
	return rows.map((row) => ({
		kind: row.kind,
		at: new Date(row.at),
		project: row.public_id ? { publicId: row.public_id, title: row.title ?? '' } : null
	}));
}
