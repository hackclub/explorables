import { type ChildProcess, execSync, spawn } from 'node:child_process';
import { closeSync, mkdirSync, openSync } from 'node:fs';
import { MOCK_CLIENT_ID, MOCK_CLIENT_SECRET, startMockHca } from '../../scripts/mock-hca.js';
import { PORTS } from '../helpers/browser.ts';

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
			EXTRA_HOSTS: 'localhost'
		},
		stdio: ['ignore', log, log]
	});
	closeSync(log);
	for (let i = 0; i < 100; i++) {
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
	execSync('pnpm exec vite build', { stdio: 'ignore' });
	const hca = await startMockHca(PORTS.hca);
	const servers = await Promise.all([
		serve('app', PORTS.app, {
			HACK_CLUB_AUTH_ISSUER: hca.issuer,
			HACK_CLUB_AUTH_CLIENT_ID: MOCK_CLIENT_ID,
			HACK_CLUB_AUTH_CLIENT_SECRET: MOCK_CLIENT_SECRET
		}),
		serve('bare', PORTS.bare, {})
	]);
	return async () => {
		await Promise.all(servers.map((server) => new Promise((resolve) => server.once('exit', resolve).kill())));
		await hca.close();
	};
}
