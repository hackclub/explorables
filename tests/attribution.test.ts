import { beforeEach, describe, expect, test } from 'vitest';
import { Browser, PORTS } from './helpers/browser.ts';
import { sourceOf } from './helpers/db.ts';

const SLACK = `http://localhost:${PORTS.slack}`;
beforeEach(async () => {
	await fetch(`${SLACK}/mock/reset`, { method: 'POST' });
});

async function arrive(username: string, path: string, referer?: string, slackId?: string) {
	const browser = new Browser();
	await browser.get(path, referer ? { referer } : {});
	await browser.logIn({ email: `${username}@example.com`, slackId });
	await browser.post('/welcome', { username, talk_about: 'knots' });
	return browser;
}

describe('where people came from', () => {
	test('the first visit is kept: the site that sent them and the page they landed on', async () => {
		const browser = await arrive('ada', '/explore?tag=math', 'https://chatgpt.com/');
		await browser.get('/?ref=slack_announcement');
		expect(await sourceOf('ada')).toMatchObject({
			first_referrer: 'https://chatgpt.com/',
			first_landing: '/explore?tag=math'
		});
	});

	test("signing in isn't a first visit, so its one-time code is never kept", async () => {
		const browser = new Browser();
		await browser.logIn({ email: 'gil@example.com' });
		await browser.post('/welcome', { username: 'gil', talk_about: 'knots' });
		expect((await sourceOf('gil')).first_landing ?? '').not.toMatch(/auth|code=/);
	});

	test('a source comes from the ref, then the utm source, then the site that sent them', async () => {
		await arrive('bob', '/?ref=slack_announcement', 'https://app.slack.com/');
		await arrive('cyd', '/?utm_source=chatgpt.com');
		await arrive('dia', '/', 'https://app.slack.com/client/T0266FRGM');
		await arrive('eda', '/', 'https://www.google.com/');
		await arrive('fin', '/');
		expect(await sourceOf('bob')).toMatchObject({ group: 'Hack Club', detail: 'slack_announcement' });
		expect(await sourceOf('cyd')).toMatchObject({ group: 'AI search', detail: 'chatgpt.com' });
		expect(await sourceOf('dia')).toMatchObject({ group: 'Hack Club', detail: 'slack' });
		expect(await sourceOf('eda')).toMatchObject({ group: 'Search', detail: 'google' });
		expect(await sourceOf('fin')).toMatchObject({ group: 'Unknown', detail: null });
	});

	test("with nothing else to go on, someone already in Hack Club's Slack came from the community", async () => {
		const created = (user: string, at: string, precision = 'exact') =>
			fetch(`${SLACK}/mock/created?user=${user}&at=${at}&precision=${precision}`, { method: 'POST' });
		await created('UOLDTIMER', '2021-03', 'month');
		await created('UNEWCOMER', new Date().toISOString());
		await arrive('oldtimer', '/', undefined, 'UOLDTIMER');
		await arrive('newcomer', '/', undefined, 'UNEWCOMER');
		await arrive('linked', '/?ref=hourofai', undefined, 'UNEWCOMER2');
		// the lookup runs after the login, in the background
		for (let i = 0; i < 50 && (await sourceOf('oldtimer')).detail === null; i++)
			await new Promise((r) => setTimeout(r, 50));
		expect(await sourceOf('oldtimer')).toMatchObject({
			group: 'Hack Club',
			detail: 'slack community',
			new_to_hack_club: false
		});
		for (let i = 0; i < 50 && (await sourceOf('newcomer')).new_to_hack_club === null; i++)
			await new Promise((r) => setTimeout(r, 50));
		expect(await sourceOf('newcomer')).toMatchObject({ group: 'Unknown', detail: null, new_to_hack_club: true });
		expect(await sourceOf('linked')).toMatchObject({ group: 'CodeAI', detail: 'hourofai' });
	});
});
