import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { DATABASE_URL } from '$app/env/private';
import * as schema from './schema.ts';

const client = postgres(DATABASE_URL, { max: 5, onnotice: () => {} });

export const db = drizzle(client, { schema });

// adapter-node emits this once in-flight requests finish, and open connections would keep the process alive
process.on('sveltekit:shutdown', () => {
	client.end({ timeout: 5 }).catch(() => {});
});
