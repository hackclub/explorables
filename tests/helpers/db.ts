import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../../src/lib/server/db/schema.ts';

// The test database, straight (tests/setup/database.ts built it). For setting up and checking rows.
const sql = postgres(process.env.DATABASE_URL ?? '', { max: 2, onnotice: () => {} });
export const db = drizzle(sql, { schema });
export const { signups, sessions } = schema;

export const resetDatabase = () => sql`truncate signups, sessions cascade`;

export const PROJECT = 'https://studio.code.org/projects/weblab2/11111111-2222-4333-8444-555555555555';

/** A saved signup (Ada, ada@example.com, a weblab2 project), with any column overridden. */
export async function createSignup(overrides: Partial<typeof signups.$inferInsert> = {}) {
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
