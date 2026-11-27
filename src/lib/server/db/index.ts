import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { DATABASE_URL } from '$app/env/private';
import * as schema from './schema.ts';

const client = postgres(DATABASE_URL, { max: 5, onnotice: () => {} });

export const db = drizzle(client, { schema });
export type Db = typeof db;

// On a deploy (SIGTERM), the Node server stops taking requests, finishes the ones in flight, then announces this; the
// open database connections are all that would keep the process alive after that.
process.on('sveltekit:shutdown' as 'exit', () => {
	client.end({ timeout: 5 }).catch(() => {});
});
