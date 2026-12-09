import { readFile } from 'node:fs/promises';
import { request } from 'node:http';
import adapter from '@sveltejs/adapter-node';
import { enhancedImages } from '@sveltejs/enhanced-img';
import { sveltekit } from '@sveltejs/kit/vite';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { startMockHca } from './scripts/mock-hca.js';
import { startMockSlack } from './scripts/mock-slack.js';

// set before anything reads them so every test process uses the test database and ignores .env
if (process.env.VITEST) {
	process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgres:///explorables_test';
	process.env.ADMIN_SLACK_IDS = 'UADMIN1';
	process.env.HACK_CLUB_AUTH_CLIENT_ID = '';
	process.env.HACK_CLUB_AUTH_CLIENT_SECRET = '';
	process.env.HACK_CLUB_AUTH_ISSUER = '';
	process.env.EXTRA_HOSTS = '';
	for (const name of [
		'BOT_TOKEN',
		'SIGNING_SECRET',
		'CLIENT_ID',
		'CLIENT_SECRET',
		'COMMENTS_CHANNEL',
		'API_URL',
		'SESSION_TOKEN',
		'SESSION_COOKIE'
	]) {
		process.env[`SLACK_${name}`] = '';
	}
}

// pnpm dev runs the mock Hack Club Auth itself when .env points logins at it
const mockHca = (): Plugin => ({
	name: 'mock-hca',
	apply: 'serve',
	async configureServer(server) {
		if (process.env.VITEST) return;
		const issuer = loadEnv(server.config.mode, process.cwd(), '').HACK_CLUB_AUTH_ISSUER;
		if (!issuer?.startsWith('http://localhost:')) return;
		// once per process, since vite restarts the server (and reruns this) when the config changes
		const port = Number(new URL(issuer).port);
		const g = globalThis as { mockHca?: Promise<unknown> };
		g.mockHca ??= startMockHca(port).catch(() => null); // null: already running on its own
		await g.mockHca;
		// passes the mock's pages through, keeping its redirect back to this address relative so https survives
		server.middlewares.use('/__mock-hca', (req, res) => {
			const upstream = request({ port, path: req.url, method: req.method, headers: req.headers }, (answer) => {
				const location = answer.headers.location;
				if (location?.startsWith(`http://${req.headers.host}/`)) {
					answer.headers.location = location.slice(`http://${req.headers.host}`.length);
				}
				res.writeHead(answer.statusCode ?? 502, answer.headers);
				answer.pipe(res);
			});
			upstream.on('error', () => res.writeHead(502).end());
			req.pipe(upstream);
		});
	}
});

// and the mock Slack, sending its events to this server
const mockSlack = (): Plugin => ({
	name: 'mock-slack',
	apply: 'serve',
	async configureServer(server) {
		if (process.env.VITEST) return;
		const api = loadEnv(server.config.mode, process.cwd(), '').SLACK_API_URL;
		if (!api?.startsWith('http://localhost:')) return;
		const g = globalThis as { mockSlack?: Promise<unknown> };
		g.mockSlack ??= startMockSlack(Number(new URL(api).port), {
			eventsUrl: `http://localhost:${server.config.server.port}/slack/events`
		}).catch(() => null);
		await g.mockSlack;
	}
});

// the Slack renderer reads only these emoji-datasource fields; the rest (other vendors' glyph flags) was ~1 MB of bundle
const EMOJI_FIELDS = ['unified', 'short_names', 'short_name', 'sort_order', 'category', 'has_img_apple'];
const slimEmoji = (): Plugin => ({
	name: 'slim-emoji',
	enforce: 'pre',
	async load(id) {
		if (!id.split('?')[0].endsWith('/emoji-datasource/emoji.json')) return;
		const pick = (entry: Record<string, unknown>) =>
			Object.fromEntries(EMOJI_FIELDS.filter((field) => field in entry).map((field) => [field, entry[field]]));
		const emoji: Record<string, unknown>[] = JSON.parse(await readFile(id.split('?')[0], 'utf8'));
		return JSON.stringify(
			emoji.map((entry) => {
				const variations = entry.skin_variations as Record<string, Record<string, unknown>> | undefined;
				return variations
					? {
							...pick(entry),
							skin_variations: Object.fromEntries(
								Object.entries(variations).map(([k, v]) => [k, { unified: v.unified }])
							)
						}
					: pick(entry);
			})
		);
	}
});

export default defineConfig({
	plugins: [
		slimEmoji(),
		mockHca(),
		mockSlack(),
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
