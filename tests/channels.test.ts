import { beforeEach, expect, test } from 'vitest';
import { Browser, PORTS } from './helpers/browser.ts';
import { addJoin } from './helpers/db.ts';

const SLACK = `http://localhost:${PORTS.slack}`;
const CHANNEL = 'CTESTEXPLORABLES';

type Call = { method: string; args: Record<string, string> };
const invited = async () =>
	((await (await fetch(`${SLACK}/mock/calls`)).json()) as Call[])
		.filter((call) => call.method === 'conversations.invite' && call.args.channel === CHANNEL)
		.map((call) => call.args.users);

beforeEach(async () => {
	await fetch(`${SLACK}/mock/reset`, { method: 'POST' });
});

test("logging in adds you to the channel, unless you've been in it before", async () => {
	await addJoin(CHANNEL, 'UORI');
	for (const [name, slackId] of [
		['ori', 'UORI'],
		['nell', 'UNELL']
	]) {
		const browser = new Browser();
		await browser.logIn({ email: `${name}@example.com`, slackId });
		await browser.get('/');
	}
	await expect.poll(invited).toContain('UNELL');
	expect(await invited()).not.toContain('UORI');
});
