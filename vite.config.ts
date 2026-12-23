import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { request } from 'node:http';
import adapter from '@sveltejs/adapter-node';
import { enhancedImages } from '@sveltejs/enhanced-img';
import { sveltekit } from '@sveltejs/kit/vite';
import type { SlimEmoji } from 'emoji-datasource/emoji.json?slim';
import postgres from 'postgres';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { startMockHca } from './scripts/mock-hca.js';
import { startMockSlack } from './scripts/mock-slack.js';
import { variables } from './src/env.ts';

// set before anything reads them so every test process uses the test database and ignores .env
if (process.env.VITEST) {
	for (const name of Object.keys(variables)) process.env[name] = '';
	process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgres:///explorables_test';
	process.env.ADMIN_SLACK_IDS = 'UADMIN1';
	process.env.ADMIN_KEY = 'UADMIN1:test-only-admin-key-0123456789abcdef';
	process.env.IP_ENCRYPTION_KEY = 'test-only-ip-encryption-key-0123456789';
	process.env.RATE_LIMITS = 'off';
}

// the funnel serves prod data, so anyone not on localhost types DEV_PASSWORD once and a year-long cookie remembers it
const devPassword = (): Plugin => ({
	name: 'dev-password',
	apply: 'serve',
	configureServer(server) {
		const password = loadEnv(server.config.mode, process.cwd(), '').DEV_PASSWORD;
		if (process.env.VITEST || !password) return;
		const key = createHash('sha256').update(`dev-password:${password}`).digest('hex');
		const page = (wrong: boolean, next: string) => `<!doctype html><meta name="viewport" content="width=device-width">
<title>Password</title><body style="font:18px system-ui;display:grid;place-items:center;min-height:90vh">
<form method="post" action="/__password"><input type="hidden" name="next" value="${next.replace(/"/g, '&quot;')}">
<label>Password <input name="password" type="password" autofocus required></label> <button>Enter</button>
${wrong ? '<p style="color:#c00">Wrong password.</p>' : ''}</form>`;
		server.middlewares.use((req, res, next) => {
			const host = (req.headers.host ?? '').replace(/:\d+$/, '');
			// Slack can't type a password, and its events are signed anyway
			if (['localhost', '127.0.0.1', '[::1]'].includes(host) || req.url?.startsWith('/slack/events')) return next();
			if ((req.headers.cookie ?? '').split(/;\s*/).includes(`dev_password=${key}`)) return next();
			if (req.method === 'POST' && req.url === '/__password') {
				let body = '';
				req.on('data', (chunk) => (body += chunk));
				req.on('end', () => {
					const form = new URLSearchParams(body);
					const to = form.get('next')?.startsWith('/') ? (form.get('next') as string) : '/';
					if (form.get('password')?.trim() !== password) {
						res.writeHead(401, { 'content-type': 'text/html' }).end(page(true, to));
						return;
					}
					res
						.writeHead(303, {
							location: to,
							'set-cookie': `dev_password=${key}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`
						})
						.end();
				});
				return;
			}
			res.writeHead(401, { 'content-type': 'text/html' }).end(page(false, req.url ?? '/'));
		});
	}
});

// pnpm dev runs the mock Hack Club Auth itself when .env points logins at it
const mockHca = (): Plugin => ({
	name: 'mock-hca',
	apply: 'serve',
	async configureServer(server) {
		if (process.env.VITEST) return;
		const env = loadEnv(server.config.mode, process.cwd(), '');
		const issuer = env.HACK_CLUB_AUTH_ISSUER;
		if (!issuer?.startsWith('http://localhost:')) return;
		const db = env.DATABASE_URL ? postgres(env.DATABASE_URL, { max: 1 }) : null;
		const findAccount = async (email: string, slackId: string | null) => {
			const [row] = db
				? await db<{ sub: string; slackId: string | null }[]>`
					select hca_sub as sub, slack_id as "slackId" from users
					where hca_sub is not null and (lower(email) = ${email} or upper(slack_id) = upper(${slackId}))
					order by welcomed_at nulls last limit 1`
				: [];
			return row ?? null;
		};
		// once per process, since vite restarts the server (and reruns this) when the config changes
		const port = Number(new URL(issuer).port);
		const g = globalThis as { mockHca?: Promise<unknown> };
		g.mockHca ??= startMockHca(port, { findAccount }).catch(() => null); // null: already running on its own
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

// emoji.json carries glyph flags for every vendor, ~1 MB the browser never reads
const EMOJI_FIELDS = {
	unified: true,
	short_names: true,
	short_name: true,
	sort_order: true,
	category: true,
	has_img_apple: true
} satisfies Record<Exclude<keyof SlimEmoji, 'skin_variations'>, true>;
const slimEmoji = (): Plugin => ({
	name: 'slim-emoji',
	enforce: 'pre',
	async load(id) {
		const [file, query] = id.split('?');
		if (query !== 'slim' || !file.endsWith('/emoji-datasource/emoji.json')) return;
		const pick = (entry: Record<string, unknown>) =>
			Object.fromEntries(
				Object.keys(EMOJI_FIELDS)
					.filter((f) => f in entry)
					.map((f) => [f, entry[f]])
			);
		type Glyph = { unified: string; image: string };
		const emoji: (Record<string, unknown> & Glyph & { skin_variations?: Record<string, Glyph> })[] = JSON.parse(
			await readFile(file, 'utf8')
		);
		const slim = emoji.map((entry) => {
			const variations = Object.entries(entry.skin_variations ?? {});
			for (const glyph of [entry, ...variations.map(([, v]) => v)])
				if (glyph.image !== `${glyph.unified.toLowerCase()}.png`)
					this.error(`emoji ${glyph.unified} has image ${glyph.image}, which shared/emoji.ts can't derive`);
			if (!variations.length) return pick(entry);
			return {
				...pick(entry),
				skin_variations: Object.fromEntries(variations.map(([k, v]) => [k, { unified: v.unified }]))
			};
		});
		return `export default ${JSON.stringify(slim)};`;
	}
});

export default defineConfig({
	plugins: [
		devPassword(),
		slimEmoji(),
		mockHca(),
		mockSlack(),
		enhancedImages(),
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
			},
			adapter: adapter(),
			// served from the root, so asset urls can be absolute strings
			paths: { relative: false },
			// sveltekit adds a nonce for its own inline script; src/hooks.server.ts adds hosts only known at runtime
			// (the thumbnail bucket, and where logging in and connecting Slack send a form)
			csp: {
				mode: 'auto',
				directives: {
					'default-src': ['self'],
					// the hash is svelte's onload/onerror="this.__e=event", which catches an image failing before hydration
					'script-src': ['self', 'unsafe-hashes', 'sha256-7dQwUgLau1NFCCGjfn9FsYptB6ZtWxJin6VohGIu20I='],
					// svelte's style: directives write style attributes
					// Google Fonts: Lato for comments, from src/lib/slack/styles/tokens.css
					'style-src': ['self', 'unsafe-inline', 'https://fonts.googleapis.com'],
					// avatars (cachet sends them on to Slack's or Gravatar's, or its own default picture), Slack emoji, thumbnail previews
					'img-src': [
						'self',
						'data:',
						'blob:',
						'https://cachet.hackclub.com',
						'https://l4-bucket.dunkirk.sh',
						'https://*.slack-edge.com',
						'https://secure.gravatar.com',
						'https://*.wp.com'
					],
					'font-src': ['self', 'https://fonts.gstatic.com'],
					'media-src': ['self'],
					// analytics, and the address lookup on shipping forms
					'connect-src': ['self', 'https://plausible.io', 'https://photon.komoot.io'],
					// explorables are on any https site; tutorial previews are here
					'frame-src': ['self', 'https:'],
					'worker-src': ['none'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self'],
					'frame-ancestors': ['none']
				}
			}
		})
	],
	// the port registered with Hack Club Auth for local logins (http://localhost:4321/auth/callback)
	server: { port: 4321, strictPort: true },
	// iOS 15 is the floor for iPhones that can't update
	build: {
		cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari15', 'ios15'],
		// emoji data gets its own chunk, loaded in parallel with the composer
		rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'emoji-data', test: /emoji-datasource/ }] } } }
	},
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
