import { error } from '@sveltejs/kit';
import { eq, sql } from 'drizzle-orm';
import { type Flag, UNFLAGGED } from '#lib/flags.ts';
import type { SourceRow } from '#lib/sources.ts';
import { db } from './db/index.ts';
import { type Ship, users } from './db/schema.ts';
import { FLAGS } from './flags.ts';
import { AUTHORS, type Author } from './projects.ts';
import { VIEW_COUNT } from './views.ts';

export const LIMIT = 300;
export const PEOPLE_PAGE = 100;

// the ref credited without an override: the RSVP's or the first login's, whichever came first

export function requireAdmin(locals: App.Locals) {
	if (locals.isAdmin) return;
	if (locals.user) error(403, 'Not an admin.', { problem: 'not_admin' });
	error(401, 'Log in to see this.', { problem: 'logged_out' });
}

const LATEST_SHIP = sql`left join lateral (
	select s.* from ships s where s.project_id = p.id order by s.created_at desc, s.id desc limit 1
) s on true`;
// sent-back projects are drafts again
const DRAFT = sql`p.approved_at is null and (s.id is null or s.decision = 'sent_back')`;
const READY = sql`p.play_url <> '' and p.source_url <> '' and p.thumbnail_key is not null`;

export const PROJECT_TABS = {
	drafts: { label: 'Drafts', where: DRAFT, time: sql`p.updated_at`, oldestFirst: false },
	ready: { label: 'Ready to ship', where: sql`${DRAFT} and ${READY}`, time: sql`p.updated_at`, oldestFirst: false },
	review: {
		label: 'Awaiting review',
		where: sql`s.id is not null and s.decision is null`,
		time: sql`s.created_at`,
		oldestFirst: true
	},
	reviewed: { label: 'Reviewed', where: sql`s.decision is not null`, time: sql`s.reviewed_at`, oldestFirst: false }
} as const;
export type ProjectTab = keyof typeof PROJECT_TABS;

const activeWithin = (interval: string) =>
	sql`(select count(*) from users where not is_test and last_active_at > now() - ${interval}::interval)::int`;
const activeOn = (daysAgo: number) =>
	sql`(select count(*) from user_days d join users u on u.id = d.user_id
		where not u.is_test and d.day = (now() at time zone 'America/New_York')::date - ${daysAgo}::int)::int`;

const TEAM_AUTHORS = sql`(
	select pa.project_id, pa.user_id, (count(*) over (partition by pa.project_id))::int as size
	from project_authors pa join projects p on p.id = pa.project_id join users u on u.id = pa.user_id
	where p.example_by is null and not u.is_test
) as authors`;

export async function counts() {
	const [row] = await db.execute<{
		people: number;
		rsvp_only: number;
		logins_only: number;
		welcomed: number;
		pioneers: number;
		teachers: number;
		team_members: number;
		active_day: number;
		active_week: number;
		active_month: number;
		active_today: number;
		active_yesterday: number;
	}>(sql`
		select
			(select count(*) from users where not is_test)::int as people,
			(select count(*) from users where not is_test and rsvp_at is not null and hca_sub is null)::int as rsvp_only,
			(select count(*) from users where not is_test and hca_sub is not null and welcomed_at is null)::int as logins_only,
			(select count(*) from users where not is_test and welcomed_at is not null)::int as welcomed,
			(select count(*) from users where pioneer_at is not null)::int as pioneers,
			(select count(*) from workshop_signups)::int as teachers,
			(select count(distinct user_id) from ${TEAM_AUTHORS} where size > 1)::int as team_members,
			${activeWithin('24 hours')} as active_day,
			${activeWithin('7 days')} as active_week,
			${activeWithin('30 days')} as active_month,
			${activeOn(0)} as active_today,
			${activeOn(1)} as active_yesterday`);
	const tabs = await db.execute<{ tab: ProjectTab; n: number }>(
		sql.join(
			Object.entries(PROJECT_TABS).map(
				([tab, { where }]) =>
					sql`select ${tab} as tab, count(*)::int as n from projects p ${LATEST_SHIP} where p.example_by is null and ${where}`
			),
			sql` union all `
		)
	);
	const teams = await db.execute<{ size: number; teams: number }>(sql`
		select size, count(distinct project_id)::int as teams from ${TEAM_AUTHORS} where size > 1 group by size order by size`);
	return {
		...row,
		projects: Object.fromEntries(tabs.map((t) => [t.tab, t.n])) as Record<ProjectTab, number>,
		teams: [...teams]
	};
}

// the utm values from whichever record first gave us their email, like credited_ref
const firstUtm = (field: 'source' | 'medium' | 'campaign' | 'content') =>
	sql.raw(
		`(case when u.rsvp_at is not null and (u.first_login_at is null or u.rsvp_at <= u.first_login_at) then u.rsvp_utm_${field} else u.utm_${field} end)`
	);

/** people counted by source group, source, and every raw value behind it, for sourceTree */
export const sourceRows = () =>
	db.execute<SourceRow>(sql`
		select source_group(source_detail(u)) as "group", source_detail(u) as detail, source_placement(u) as placement,
			credited_ref(u) as ref, ${firstUtm('source')} as "utmSource", ${firstUtm('medium')} as medium,
			${firstUtm('campaign')} as campaign, ${firstUtm('content')} as content,
			substring(u.first_referrer from '^[a-zA-Z]+://([^/?#]+)') as referrer,
			u.source_override is not null as overridden,
			count(*)::int as people, count(u.welcomed_at)::int as welcomed,
			(count(*) filter (where new_to_hack_club(u)))::int as newcomers
		from users u where not u.is_test group by 1, 2, 3, 4, 5, 6, 7, 8, 9, 10`);

export type ProjectFilters = {
	tab: ProjectTab;
	q: string;
	has: string;
	lacks: string;
	/** public ids, empty for every project */
	ids: string[];
	sort: 'newest' | 'oldest';
};

export function readProjectFilters(params: URLSearchParams): ProjectFilters {
	const show = params.get('show');
	const tab: ProjectTab = show && Object.hasOwn(PROJECT_TABS, show) ? (show as ProjectTab) : 'review';
	const sort = params.get('sort');
	return {
		tab,
		q: params.get('q')?.trim() ?? '',
		has: params.get('has') ?? '',
		lacks: params.get('lacks') ?? '',
		ids: params.get('ids')?.split(',').filter(Boolean) ?? [],
		sort: sort === 'newest' || sort === 'oldest' ? sort : PROJECT_TABS[tab].oldestFirst ? 'oldest' : 'newest'
	};
}

function projectQuery({ tab, q, has, lacks, ids, sort }: ProjectFilters) {
	const filters = [sql`p.example_by is null`, PROJECT_TABS[tab].where];
	if (q) {
		const pattern = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
		filters.push(sql`(p.title ilike ${pattern} or p.description ilike ${pattern} or p.public_id = ${q}
			or exists (select 1 from project_authors pa join users u on u.id = pa.user_id
				where pa.project_id = p.id and u.username ilike ${pattern}))`);
	}
	const flagged = (flag: string) =>
		sql`exists (select 1 from project_flags f where f.project_id = p.id and f.flag = ${flag})`;
	if (has === UNFLAGGED) filters.push(sql`not exists (select 1 from project_flags f where f.project_id = p.id)`);
	else if (has) filters.push(flagged(has));
	if (lacks) filters.push(sql`not ${flagged(lacks)}`);
	if (ids.length) {
		filters.push(
			sql`p.public_id in (${sql.join(
				ids.map((id) => sql`${id}`),
				sql`, `
			)})`
		);
	}
	const time = PROJECT_TABS[tab].time;
	return {
		where: sql.join(filters, sql` and `),
		order: sort === 'oldest' ? sql`${time} asc, p.id asc` : sql`${time} desc nulls last, p.id desc`
	};
}

export function projectList(filters: ProjectFilters) {
	const { where, order } = projectQuery(filters);
	return db.execute<{
		public_id: string;
		title: string;
		thumbnail_key: string | null;
		authors: Author[] | null;
		views: number;
		updated_at: string;
		shipped_at: string | null;
		hours_spent: number | null;
		decision: Ship['decision'];
		tokens: number | null;
		flags: Flag[] | null;
	}>(sql`
		select p.public_id, p.title, p.thumbnail_key, ${AUTHORS} as authors, ${VIEW_COUNT} as views, p.updated_at,
			s.created_at as shipped_at, s.hours_spent, s.decision, s.tokens, ${FLAGS} as flags
		from projects p ${LATEST_SHIP}
		where ${where}
		order by ${order}
		limit ${LIMIT}`);
}

/** the projects on either side of where this one sorts in the filtered list, even once it no longer matches */
export async function projectNeighbors(publicId: string, filters: ProjectFilters) {
	const { where } = projectQuery(filters);
	const time = PROJECT_TABS[filters.tab].time;
	const [row] = await db.execute<{
		before: string | null;
		after: string | null;
		position: number;
		total: number;
		listed: boolean;
	}>(sql`
		with me as (select ${time} as t, p.id from projects p ${LATEST_SHIP} where p.public_id = ${publicId})
		select
			(select p.public_id from projects p ${LATEST_SHIP}, me where ${where} and (${time}, p.id) < (me.t, me.id)
				order by ${time} desc, p.id desc limit 1) as before,
			(select p.public_id from projects p ${LATEST_SHIP}, me where ${where} and (${time}, p.id) > (me.t, me.id)
				order by ${time} asc, p.id asc limit 1) as after,
			(select count(*)::int from projects p ${LATEST_SHIP}, me where ${where} and (${time}, p.id) < (me.t, me.id)) as position,
			(select count(*)::int from projects p ${LATEST_SHIP} where ${where}) as total,
			exists (select 1 from projects p ${LATEST_SHIP} where ${where} and p.public_id = ${publicId}) as listed`);
	const oldestFirst = filters.sort === 'oldest';
	return {
		previous: (oldestFirst ? row?.before : row?.after) ?? null,
		next: (oldestFirst ? row?.after : row?.before) ?? null,
		position: row?.listed ? (oldestFirst ? row.position + 1 : row.total - row.position) : null,
		total: row?.total ?? 0
	};
}

export const PEOPLE_FILTERS = {
	all: { label: 'Everyone', where: sql`not u.is_test` },
	rsvps: { label: "RSVP'd, never logged in", where: sql`not u.is_test and u.hca_sub is null` },
	logins: {
		label: "Logged in, didn't finish welcome",
		where: sql`not u.is_test and u.hca_sub is not null and u.welcomed_at is null`
	},
	welcomed: { label: 'Finished welcome', where: sql`not u.is_test and u.welcomed_at is not null` },
	pioneers: { label: 'Pioneers', where: sql`u.pioneer_at is not null` },
	tests: { label: 'Tests', where: sql`u.is_test` }
} as const;
export type PeopleFilter = keyof typeof PEOPLE_FILTERS;

export function peopleList(filter: PeopleFilter, query: string, page = 1) {
	const like = `%${query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
	const search = query
		? sql`and (u.email ilike ${like} or u.username ilike ${like} or u.slack_id ilike ${like} or u.first_name ilike ${like} or u.last_name ilike ${like})`
		: sql``;
	return db.execute<{
		id: string;
		email: string | null;
		first_name: string | null;
		last_name: string | null;
		username: string | null;
		slack_id: string | null;
		source_group: string;
		source: string | null;
		placement: string | null;
		auto_group: string;
		auto_source: string | null;
		auto_placement: string | null;
		overridden: boolean;
		ref: string | null;
		utm_source: string | null;
		utm_medium: string | null;
		utm_campaign: string | null;
		utm_content: string | null;
		first_referrer: string | null;
		first_landing: string | null;
		first_visit_at: string | null;
		slack_created_at: string | null;
		slack_created_precision: string | null;
		new_to_hack_club: boolean | null;
		created_at: string;
		hca_sub: string | null;
		welcomed_at: string | null;
		pioneer_at: string | null;
		is_test: boolean;
		verification_status: string | null;
		projects: number;
	}>(sql`
		select u.id, u.email, u.first_name, u.last_name, u.username, u.slack_id,
			source_group(source_detail(u)) as source_group, source_detail(u) as source, source_placement(u) as placement,
			source_group(auto_source_detail(u)) as auto_group, auto_source_detail(u) as auto_source,
			auto_source_placement(u) as auto_placement, u.source_override is not null as overridden,
			credited_ref(u) as ref, ${firstUtm('source')} as utm_source, ${firstUtm('medium')} as utm_medium,
			${firstUtm('campaign')} as utm_campaign, ${firstUtm('content')} as utm_content,
			u.first_referrer, u.first_landing, u.first_visit_at, u.slack_created_at, u.slack_created_precision,
			new_to_hack_club(u) as new_to_hack_club,
			u.created_at, u.hca_sub, u.welcomed_at, u.pioneer_at, u.is_test, u.verification_status,
			(select count(*)::int from project_authors pa where pa.user_id = u.id) as projects
		from users u
		where ${PEOPLE_FILTERS[filter].where} ${search}
		order by u.created_at desc, u.id
		limit ${PEOPLE_PAGE + 1} offset ${(page - 1) * PEOPLE_PAGE}`);
}

export const setTest = (id: string, on: boolean) =>
	db.update(users).set({ isTest: on, updatedAt: new Date() }).where(eq(users.id, id));

/** credits a source and placement by hand (source '' for Unknown), or null to go back to what the rules say */
export const setSource = (id: string, override: { source: string; placement: string | null } | null) =>
	db
		.update(users)
		.set({
			sourceOverride: override?.source ?? null,
			sourceOverridePlacement: override?.placement ?? null,
			updatedAt: new Date()
		})
		.where(eq(users.id, id));

/** every source and placement the rules have given someone, which is what an admin can credit people to (Other is what no rule names yet) */
export const sourceChoices = () =>
	db.execute<{ group: string; source: string; placement: string | null }>(sql`
		select distinct source_group(auto_source_detail(u)) as "group", auto_source_detail(u) as source,
			auto_source_placement(u) as placement
		from users u where not u.is_test and source_group(auto_source_detail(u)) not in ('Unknown', 'Other')`);

/** ends every session of the person, so each device has to log in again */
export async function logOutEverywhere(id: string) {
	await db.execute(sql`delete from sessions where hca_sub = (select hca_sub from users where id = ${id})`);
}

export const setPioneer = (id: string, on: boolean) =>
	db
		.update(users)
		.set({ pioneerAt: on ? sql`coalesce(${users.pioneerAt}, now())` : null, updatedAt: new Date() })
		.where(eq(users.id, id));
