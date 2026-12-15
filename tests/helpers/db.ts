import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { projectAuthors, projects, signups, users, workshopSignups } from '../../src/lib/server/db/schema.ts';
import { newPublicId } from '../../src/lib/server/public-id.ts';

const sql = postgres(process.env.DATABASE_URL ?? '', { max: 2, onnotice: () => {} });
const db = drizzle(sql);

export const resetDatabase = () =>
	sql`truncate signups, sessions, workshop_signups, users, projects, slack_users cascade`;

export const PROJECT = 'https://studio.code.org/projects/weblab2/11111111-2222-4333-8444-555555555555';

export async function createSignup(overrides?: Partial<typeof signups.$inferInsert>) {
	const [signup] = await db
		.insert(signups)
		.values({
			firstName: 'Ada',
			email: 'ada@example.com',
			projectUrl: PROJECT,
			projectLab: 'weblab2',
			projectId: '11111111-2222-4333-8444-555555555555',
			ageConfirmed: true,
			...overrides
		})
		.returning();
	return signup;
}

export const findSignup = async (id: string) => (await db.select().from(signups).where(eq(signups.id, id)))[0];
export const allSignups = () => db.select().from(signups);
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
			shippedAt: new Date(),
			...overrides
		})
		.returning();
	await db.insert(projectAuthors).values({ projectId: project.id, userId: authorId });
	return project;
}

export const findProject = async (id: number) => (await db.select().from(projects).where(eq(projects.id, id)))[0];
export const allProjects = () => db.select().from(projects);
export const findUser = async (username: string) =>
	(await db.select().from(users).where(eq(users.username, username)))[0];
export const findLogin = async (hcaSub: string) => (await db.select().from(users).where(eq(users.hcaSub, hcaSub)))[0];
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
