import { and, eq, sql } from 'drizzle-orm';
import type { Flag, HistoryEvent } from '#lib/flags.ts';
import { db } from './db/index.ts';
import { projectFlags, reviewNotes } from './db/schema.ts';

/** each project's flags as json, oldest first */
export const FLAGS = sql`(
	select json_agg(json_build_object('id', f.id, 'flag', f.flag, 'note', f.note, 'byClaude', f.by_claude, 'at', f.created_at,
		'setBy', case when u.id is null then null else json_build_object('username', u.username, 'slackId', u.slack_id) end)
		order by f.created_at, f.id)
	from project_flags f left join users u on u.id = f.set_by
	where f.project_id = p.id
)`;

export async function projectFlagsOf(projectId: number): Promise<Flag[]> {
	const [row] = await db.execute<{ flags: Flag[] | null }>(
		sql`select ${FLAGS} as flags from projects p where p.id = ${projectId}`
	);
	return row?.flags ?? [];
}

/** every flag in use, most used first */
export const flagsInUse = () =>
	db.execute<{ flag: string; common: boolean }>(sql`
		select flag, count(distinct project_id) >= 2 as common
		from project_flags group by flag order by count(distinct project_id) desc, flag`);

/** does nothing if this setter already gave it */
export async function addFlag(projectId: number, setBy: string, flag: string) {
	const [same] = await db
		.select({ id: projectFlags.id })
		.from(projectFlags)
		.where(
			and(
				eq(projectFlags.projectId, projectId),
				eq(projectFlags.flag, flag),
				eq(projectFlags.setBy, setBy),
				eq(projectFlags.byClaude, false)
			)
		);
	if (!same) await db.insert(projectFlags).values({ projectId, flag, setBy });
}

export async function removeFlag(projectId: number, id: number) {
	await db.delete(projectFlags).where(and(eq(projectFlags.id, id), eq(projectFlags.projectId, projectId)));
}

/** the latest ship of each other project by anyone on this project's team, newest first */
export const otherShips = (projectId: number) =>
	db.execute<{ public_id: string; title: string; at: string; hours_spent: number | null; decision: string | null }>(sql`
		select * from (
			select distinct on (p.id) p.public_id, p.title, s.created_at as at, s.hours_spent, s.decision
			from ships s join projects p on p.id = s.project_id
			where p.id <> ${projectId} and exists (
				select 1 from project_authors pa join project_authors mine on mine.user_id = pa.user_id
				where pa.project_id = p.id and mine.project_id = ${projectId})
			order by p.id, s.created_at desc, s.id desc
		) latest
		order by at desc
		limit 30`);

export async function shipHackatime(shipId: number) {
	const [row] = await db.execute<{ projects: string[] | null; seconds: number | null; at: string | null }>(
		sql`select hackatime_projects as projects, hackatime_seconds as seconds, hackatime_at as at from ships where id = ${shipId}`
	);
	return row?.at ? { projects: row.projects ?? [], seconds: row.seconds ?? 0, at: row.at } : null;
}

export async function reviewNoteOf(projectId: number) {
	const [row] = await db.execute<{ text: string; by: string | null; at: string }>(sql`
		select n.text, u.username as by, n.updated_at as at
		from review_notes n left join users u on u.id = n.updated_by where n.project_id = ${projectId}`);
	return row ? { text: row.text, by: row.by, at: new Date(row.at).toISOString() } : null;
}

export async function setReviewNote(projectId: number, updatedBy: string, text: string) {
	if (!text) {
		await db.delete(reviewNotes).where(eq(reviewNotes.projectId, projectId));
		return;
	}
	await db
		.insert(reviewNotes)
		.values({ projectId, text, updatedBy })
		.onConflictDoUpdate({ target: reviewNotes.projectId, set: { text, updatedBy, updatedAt: sql`now()` } });
}

/** what happened to each project and when, oldest first */
export async function histories(projectIds: number[]): Promise<Map<number, HistoryEvent[]>> {
	const ids = sql`(${sql.join(
		projectIds.map((id) => sql`${id}`),
		sql`, `
	)})`;
	const rows = projectIds.length
		? await db.execute<{ project_id: number; at: string; label: string; detail: string | null }>(sql`
			select * from (
				select p.id as project_id, p.created_at as at, 'Started' as label, null as detail from projects p
				union all select p.id, p.play_url_added_at, 'Play link added', null from projects p
				union all select p.id, p.source_url_added_at, 'Source link added', null from projects p
				union all select p.id, p.thumbnail_added_at, 'Thumbnail added', null from projects p
				union all select p.id, p.description_added_at, 'Description added', null from projects p
				union all select p.id, p.inspiration_added_at, 'Inspiration added', null from projects p
				union all select s.project_id, s.created_at, 'Shipped',
					case when s.hours_spent is null then null else s.hours_spent || 'h claimed' end from ships s
				union all select s.project_id, s.reviewed_at,
					case s.decision when 'approved' then 'Approved' else 'Sent back' end,
					concat_ws(', ', case when s.decision = 'approved' then concat(s.hours, 'h, ', s.tokens, ' tokens') else s.reason end,
						'by ' || (select u.username from users u where u.id = s.reviewed_by))
				from ships s where s.decision is not null
			) events
			where at is not null and project_id in ${ids}
			order by at`)
		: [];
	const byProject = new Map<number, HistoryEvent[]>();
	for (const row of rows) {
		const list = byProject.get(row.project_id) ?? [];
		list.push({ at: new Date(row.at).toISOString(), label: row.label, detail: row.detail });
		byProject.set(row.project_id, list);
	}
	return byProject;
}

/** every project they're on, drafts too, with its history, for admins */
export async function everyProjectOf(userId: string) {
	const rows = await db.execute<{ id: number; public_id: string; title: string; status: string }>(sql`
		select p.id, p.public_id, p.title,
			case when p.approved_at is not null then 'Approved'
				when s.decision is null and s.id is not null then 'Awaiting review'
				when s.decision = 'sent_back' then 'Sent back'
				else 'Draft' end as status
		from projects p join project_authors pa on pa.project_id = p.id and pa.user_id = ${userId}
		left join lateral (select * from ships s where s.project_id = p.id order by s.created_at desc, s.id desc limit 1) s on true
		order by p.created_at desc`);
	const events = await histories(rows.map((row) => row.id));
	return rows.map((row) => ({
		publicId: row.public_id,
		title: row.title,
		status: row.status,
		history: events.get(row.id) ?? []
	}));
}
