import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

// Tests get their own database (never the development one) and their own settings, not .env's. Set here, before
// anything reads them, so every test process inherits them.
if (process.env.VITEST) {
	process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgres:///explorables_test';
	process.env.ADMIN_SLACK_IDS = 'UADMIN1';
	process.env.HACK_CLUB_AUTH_CLIENT_ID = '';
	process.env.HACK_CLUB_AUTH_CLIENT_SECRET = '';
	process.env.HACK_CLUB_AUTH_ISSUER = '';
	process.env.EXTRA_HOSTS = '';
}

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
			},
			adapter: adapter()
		})
	],
	// The port registered with Hack Club Auth for local logins (http://localhost:4321/auth/callback).
	server: { port: 4321, strictPort: true },
	test: {
		expect: { requireAssertions: true },
		// One test file at a time: they share the test database, which each test starts empty (tests/setup/each.ts).
		fileParallelism: false,
		maxWorkers: 1,
		globalSetup: ['tests/setup/database.ts'],
		projects: [
			{
				// Unit tests next to the code (src/**/*.test.ts), against the test database where they need one.
				extends: './vite.config.ts',
				test: {
					name: 'unit',
					environment: 'node',
					include: ['src/**/*.test.ts'],
					setupFiles: ['tests/setup/each.ts']
				}
			},
			{
				// Whole-app tests over HTTP against a production build, with JavaScript out of the picture (tests/).
				extends: './vite.config.ts',
				test: {
					name: 'integration',
					environment: 'node',
					include: ['tests/**/*.test.ts'],
					globalSetup: ['tests/setup/server.ts'],
					setupFiles: ['tests/setup/each.ts'],
					testTimeout: 20_000
				}
			}
		]
	}
});
