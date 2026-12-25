import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

const url = process.env.DATABASE_URL;
if (!url) {
	console.error('migrate: DATABASE_URL is not set');
	process.exit(1);
}

const LOCK_ID = 727_000_001; // advisory lock so two replicas never migrate at once
const sql = postgres(url, { max: 1, onnotice: () => {} });

try {
	await sql`select pg_advisory_lock(${LOCK_ID})`;
	await migrate(drizzle(sql), { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
	console.log('migrate: up to date');
} catch (error) {
	console.error('migrate: failed', error);
	process.exitCode = 1;
} finally {
	await sql`select pg_advisory_unlock(${LOCK_ID})`.catch(() => {});
	await sql.end();
}
