import { defineConfig } from 'drizzle-kit';

// `pnpm db:generate` writes a new migration to ./drizzle from changes in the schema; `pnpm db:migrate` applies them
// (the server's container does that on start, see scripts/migrate.js).
export default defineConfig({
	schema: './src/lib/server/db/schema.ts',
	out: './drizzle',
	dialect: 'postgresql',
	dbCredentials: { url: process.env.DATABASE_URL ?? '' },
	strict: true
});
