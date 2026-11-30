import adapter from '@sveltejs/adapter-node';
import { enhancedImages } from '@sveltejs/enhanced-img';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

// set before anything reads them so every test process uses the test database and ignores .env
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
		enhancedImages(),
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
			},
			adapter: adapter()
		})
	],
	// the port registered with Hack Club Auth for local logins (http://localhost:4321/auth/callback)
	server: { port: 4321, strictPort: true },
	// iOS 15 is the floor for iPhones that can't update
	build: { cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari15', 'ios15'] },
	test: {
		expect: { requireAssertions: true },
		// test files share one database, emptied before each test
		fileParallelism: false,
		globalSetup: ['tests/setup/database.ts'],
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'unit',
					environment: 'node',
					include: ['src/**/*.test.ts'],
					setupFiles: ['tests/setup/each.ts']
				}
			},
			{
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
