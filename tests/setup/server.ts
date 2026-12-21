import { type ChildProcess, execSync, spawn } from 'node:child_process';
import { closeSync, mkdirSync, openSync } from 'node:fs';
import { connect } from 'node:net';
import { MOCK_CLIENT_ID, MOCK_CLIENT_SECRET, startMockHca } from '../../scripts/mock-hca.js';
import { MOCK_SLACK, startMockSlack } from '../../scripts/mock-slack.js';
import { PORTS } from '../helpers/browser.ts';

const listening = (port: number) =>
	new Promise<boolean>((resolve) => {
		const socket = connect(port, 'localhost');
		socket.once('connect', () => {
			socket.destroy();
			resolve(true);
		});
		socket.once('error', () => resolve(false));
	});

async function serve(name: string, port: number, env: Record<string, string>): Promise<ChildProcess> {
	mkdirSync('test-results', { recursive: true });
	const log = openSync(`test-results/server-${name}.log`, 'w');
	const server = spawn('node', ['build'], {
		env: {
			...process.env,
			...env,
			PORT: String(port),
			HOST: '127.0.0.1',
			// adapter-node assumes https without ORIGIN
			ORIGIN: `http://localhost:${port}`,
			EXTRA_HOSTS: 'localhost',
			EMBED_CHECK: 'off',
			RATE_LIMITS: 'off',
			// as the Dockerfile sets it
			BODY_SIZE_LIMIT: '21M'
		},
		stdio: ['ignore', log, log]
	});
	closeSync(log);
	for (let i = 0; i < 100; i++) {
		if (server.exitCode !== null) throw new Error(`the ${name} server exited (see test-results/server-${name}.log)`);
		const up = await fetch(`http://localhost:${port}/up`).then(
			(r) => r.ok,
			() => false
		);
		if (up) return server;
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
	throw new Error(`the ${name} server didn't start (see test-results/server-${name}.log)`);
}

export default async function setup() {
	for (const port of Object.values(PORTS)) {
		if (await listening(port)) {
			throw new Error(`port ${port} is taken, probably by another test run (lsof -nP -iTCP:${port} -sTCP:LISTEN)`);
		}
	}
	execSync('pnpm exec vite build', { stdio: 'ignore' });
	const hca = await startMockHca(PORTS.hca);
	const slack = await startMockSlack(PORTS.slack);
	const servers = await Promise.all([
		serve('app', PORTS.app, {
			HACK_CLUB_AUTH_ISSUER: hca.issuer,
			HACK_CLUB_AUTH_CLIENT_ID: MOCK_CLIENT_ID,
			HACK_CLUB_AUTH_CLIENT_SECRET: MOCK_CLIENT_SECRET,
			PLATFORM: 'open',
			SLACK_API_URL: slack.url,
			SLACK_BOT_TOKEN: MOCK_SLACK.botToken,
			SLACK_SIGNING_SECRET: MOCK_SLACK.signingSecret,
			SLACK_CLIENT_ID: MOCK_SLACK.clientId,
			SLACK_CLIENT_SECRET: MOCK_SLACK.clientSecret,
			SLACK_CHANNEL: 'CTESTEXPLORABLES',
			SLACK_COMMENTS_CHANNEL: 'CTESTCOMMENTS',
			ARGUS_API_URL: `${slack.url}/argus`,
			ARGUS_API_KEY: 'argus_mock_key'
		}),
		serve('bare', PORTS.bare, {})
	]);
	return async () => {
		await Promise.all(servers.map((server) => new Promise((resolve) => server.once('exit', resolve).kill())));
		await hca.close();
		await slack.close();
	};
}
