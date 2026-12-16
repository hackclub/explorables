import { eq, isNotNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { projectAuthors, projects, ships, users, workshopSignups } from '../../src/lib/server/db/schema.ts';
import { newPublicId } from '../../src/lib/server/public-id.ts';
import { rsvpOf } from '../../src/lib/server/rsvp.ts';

const sql = postgres(process.env.DATABASE_URL ?? '', { max: 2, onnotice: () => {} });
const db = drizzle(sql);

export const resetDatabase = () => sql`truncate sessions, workshop_signups, users, projects, slack_users cascade`;

export const PROJECT = 'https://studio.code.org/projects/weblab2/11111111-2222-4333-8444-555555555555';

type RsvpFixture = Partial<{
	firstName: string;
	email: string;
	hcaSub: string | null;
	projectUrl: string;
	projectLab: string;
	projectId: string;
	ageConfirmed: boolean;
	addressLine1: string | null;
	country: string | null;
	ref: string | null;
	isTest: boolean;
	createdAt: Date;
}>;

// a users row from the RSVP form that never logged in
export async function createSignup(overrides: RsvpFixture = {}) {
	const o = { ...RSVP, ...overrides };
	const at = o.createdAt ?? new Date();
	const [row] = await db
		.insert(users)
		.values({
			firstName: o.firstName,
			email: o.email,
			hcaSub: o.hcaSub ?? null,
			hourOfAiUrl: o.projectUrl || null,
			hourOfAiLab: o.projectLab || null,
			hourOfAiId: o.projectId || null,
			ageConfirmed: o.ageConfirmed,
			rsvpAddressLine1: o.addressLine1 ?? null,
			rsvpCountry: o.country ?? null,
			rsvpRef: o.ref ?? null,
			isTest: o.isTest ?? false,
			rsvpAt: at,
			createdAt: at
		})
		.returning();
	return rsvpOf(row);
}
const RSVP = {
	firstName: 'Ada',
	email: 'ada@example.com',
	projectUrl: PROJECT,
	projectLab: 'weblab2',
	projectId: '11111111-2222-4333-8444-555555555555',
	ageConfirmed: true
};

export const findSignup = async (id: string) => rsvpOf((await db.select().from(users).where(eq(users.id, id)))[0]);
export const allSignups = async () =>
	(await db.select().from(users).where(isNotNull(users.rsvpAt)).orderBy(users.rsvpAt)).map(rsvpOf);
export const statsSignups = () => sql`select ref, has_project from stats.signups order by created_at`;
export const allWorkshopSignups = () => db.select().from(workshopSignups);

export async function createUser(username: string, overrides?: Partial<typeof users.$inferInsert>) {
	const [user] = await db
		.insert(users)
		.values({ hcaSub: `hca-${username}@example.com`, username, welcomedAt: new Date(), ...overrides })
		.returning();
	return user;
}

export async function createProject(authorId: string, overrides?: Partial<typeof projects.$inferInsert>) {
	const [project] = await db
		.insert(projects)
		.values({
			publicId: newPublicId(),
			title: 'Why is the sky blue?',
			playUrl: 'https://ada.github.io/sky/',
			approvedAt: new Date(),
			...overrides
		})
		.returning();
	await db.insert(projectAuthors).values({ projectId: project.id, userId: authorId });
	return project;
}

export async function addShip(projectId: number, overrides?: Partial<typeof ships.$inferInsert>) {
	const [ship] = await db
		.insert(ships)
		.values({ projectId, ...overrides })
		.returning();
	return ship;
}
export const approve = (projectId: number, tokens: number) =>
	addShip(projectId, { decision: 'approved', tokens, minutes: 60, reviewedAt: new Date() });
export const findShips = (projectId: number) =>
	db.select().from(ships).where(eq(ships.projectId, projectId)).orderBy(ships.id);

export const findProject = async (id: number) => (await db.select().from(projects).where(eq(projects.id, id)))[0];
export const allProjects = () => db.select().from(projects);
export const findUser = async (username: string) =>
	(await db.select().from(users).where(eq(users.username, username)))[0];
export const findLogin = async (hcaSub: string) => (await db.select().from(users).where(eq(users.hcaSub, hcaSub)))[0];
export const creditedRef = async (id: string) =>
	(await sql`select credited_ref(u) as ref from users u where id = ${id}`)[0].ref as string | null;
export const peopleCount = async () => (await sql`select count(*)::int as n from stats.people`)[0].n;
export const makePioneer = (username: string) =>
	db.update(users).set({ pioneerAt: new Date() }).where(eq(users.username, username));
// most tests start from an account with nothing in it, not the draft /welcome makes
export async function dropWelcomeDraft(username: string) {
	const user = await findUser(username);
	await db.delete(projects).where(eq(projects.createdBy, user.id));
}
export const claimRows = () => sql`select prize, quantity, tokens from prize_claims order by prize`;
export const viewRows = () =>
	sql`select project_id, user_id, seconds, ip_key, ip from project_views order by created_at`;

export const createSlackUser = (slackId: string, name: string) =>
	sql`insert into slack_users (slack_id, name) values (${slackId}, ${name})`;
