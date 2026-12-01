import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { signups, workshopSignups } from '../../src/lib/server/db/schema.ts';

const sql = postgres(process.env.DATABASE_URL ?? '', { max: 2, onnotice: () => {} });
const db = drizzle(sql);

export const resetDatabase = () => sql`truncate signups, sessions, workshop_signups cascade`;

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
