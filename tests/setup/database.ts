import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

// Before any test: the test database, rebuilt from the migrations (so the tests also prove the migrations work).
export default async function setup() {
	const url = process.env.DATABASE_URL ?? '';
	if (!/test/.test(new URL(url).pathname)) {
		throw new Error(`Refusing to wipe ${url}: tests only run against a database with "test" in its name.`);
	}
	const sql = postgres(url, { max: 1, onnotice: () => {} });
	try {
		await sql`drop schema if exists public cascade`;
		await sql`drop schema if exists drizzle cascade`;
		await sql`create schema public`;
		await migrate(drizzle(sql), { migrationsFolder: 'drizzle' });
	} finally {
		await sql.end();
	}
}
