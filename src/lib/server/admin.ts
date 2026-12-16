import { error } from '@sveltejs/kit';
import { eq, sql } from 'drizzle-orm';
import { db } from './db/index.ts';
import { type Ship, users } from './db/schema.ts';
import { AUTHORS, type Author } from './projects.ts';
import { VIEW_COUNT } from './views.ts';

export const LIMIT = 300;

// the ref credited without an override: the RSVP's or the first login's, whichever came first
const NATURAL_REF = sql`case when rsvp_at is not null and (first_login_at is null or rsvp_at <= first_login_at) then lower(rsvp_ref) else lower(ref) end`;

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
	drafts: { label: 'Drafts', where: DRAFT, order: sql`p.updated_at desc` },
	ready: { label: 'Ready to ship', where: sql`${DRAFT} and ${READY}`, order: sql`p.updated_at desc` },
	review: { label: 'Awaiting review', where: sql`s.id is not null and s.decision is null`, order: sql`s.created_at` },
	reviewed: { label: 'Reviewed', where: sql`s.decision is not null`, order: sql`s.reviewed_at desc` }
} as const;
export type ProjectTab = keyof typeof PROJECT_TABS;

export async function counts() {
	const [row] = await db.execute<{
		people: number;
		rsvp_only: number;
		logins_only: number;
		welcomed: number;
		pioneers: number;
		teachers: number;
	}>(sql`
		select
			(select count(*) from users where not is_test)::int as people,
			(select count(*) from users where not is_test and rsvp_at is not null and hca_sub is null)::int as rsvp_only,
			(select count(*) from users where not is_test and hca_sub is not null and welcomed_at is null)::int as logins_only,
			(select count(*) from users where not is_test and welcomed_at is not null)::int as welcomed,
			(select count(*) from users where pioneer_at is not null)::int as pioneers,
			(select count(*) from workshop_signups)::int as teachers`);
	const tabs = await db.execute<{ tab: ProjectTab; n: number }>(
		sql.join(
			Object.entries(PROJECT_TABS).map(
				([tab, { where }]) =>
					sql`select ${tab} as tab, count(*)::int as n from projects p ${LATEST_SHIP} where p.example_by is null and ${where}`
			),
			sql` union all `
		)
	);
	return { ...row, projects: Object.fromEntries(tabs.map((t) => [t.tab, t.n])) as Record<ProjectTab, number> };
}

export const refTable = () =>
	db.execute<{ ref: string | null; people: number; welcomed: number }>(sql`
		select credited_ref(u) as ref, count(*)::int as people, count(u.welcomed_at)::int as welcomed
		from users u where not u.is_test group by 1 order by 2 desc, 1`);

export const projectList = (tab: ProjectTab) =>
	db.execute<{
		public_id: string;
		title: string;
		authors: Author[] | null;
		play: boolean;
		source: boolean;
		thumbnail: boolean;
		description: boolean;
		views: number;
		updated_at: string;
		shipped_at: string | null;
		decision: Ship['decision'];
		tokens: number | null;
	}>(sql`
		select p.public_id, p.title, ${AUTHORS} as authors,
			p.play_url <> '' as play, p.source_url <> '' as source, p.thumbnail_key is not null as thumbnail,
			p.description <> '' as description, ${VIEW_COUNT} as views, p.updated_at,
			s.created_at as shipped_at, s.decision, s.tokens
		from projects p ${LATEST_SHIP}
		where p.example_by is null and ${PROJECT_TABS[tab].where}
		order by ${PROJECT_TABS[tab].order}
		limit ${LIMIT}`);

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

export function peopleList(filter: PeopleFilter, query: string) {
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
		ref: string | null;
		ref_override: string | null;
		natural_ref: string | null;
		created_at: string;
		hca_sub: string | null;
		welcomed_at: string | null;
		pioneer_at: string | null;
		is_test: boolean;
		verification_status: string | null;
		projects: number;
	}>(sql`
		select u.id, u.email, u.first_name, u.last_name, u.username, u.slack_id, credited_ref(u) as ref, u.ref_override,
			${NATURAL_REF} as natural_ref,
			u.created_at, u.hca_sub, u.welcomed_at, u.pioneer_at, u.is_test, u.verification_status,
			(select count(*)::int from project_authors pa where pa.user_id = u.id) as projects
		from users u
		where ${PEOPLE_FILTERS[filter].where} ${search}
		order by u.created_at desc
		limit ${LIMIT}`);
}

export const setTest = (id: string, on: boolean) =>
	db.update(users).set({ isTest: on, updatedAt: new Date() }).where(eq(users.id, id));

/** credits this ref ('' for none), and the ref they came with clears the override */
export const setRef = (id: string, ref: string) =>
	db
		.update(users)
		.set({
			refOverride: sql`case when ${NATURAL_REF} is not distinct from ${ref || null} then null else ${ref} end`,
			updatedAt: new Date()
		})
		.where(eq(users.id, id));
/** ends every session of the person, so each device has to log in again */
export async function logOutEverywhere(id: string) {
	await db.execute(sql`delete from sessions where hca_sub = (select hca_sub from users where id = ${id})`);
}

export const setPioneer = (id: string, on: boolean) =>
	db
		.update(users)
		.set({ pioneerAt: on ? sql`coalesce(${users.pioneerAt}, now())` : null, updatedAt: new Date() })
		.where(eq(users.id, id));
