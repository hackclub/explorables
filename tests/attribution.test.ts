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

	test('a source comes from a ref we know, then the utm source, then the site that sent them', async () => {
		await arrive('bob', '/?ref=slack_announcement', 'https://app.slack.com/');
		await arrive('ann', '/?ref=announcements_email');
		await arrive('cyd', '/?utm_source=chatgpt.com');
		await arrive('dia', '/', 'https://app.slack.com/client/T0266FRGM');
		await arrive('eda', '/', 'https://www.google.com/');
		await arrive('fin', '/');
		await arrive('gus', '/?ref=madeup', 'https://www.google.com/');
		await arrive('hal', '/?ref=madeup');
		await arrive('ike', '/', 'https://search.brave.com/search?q=explorables');
		await arrive('jud', '/welcome', 'https://auth.hackclub.com/');
		expect(await sourceOf('bob')).toMatchObject({ group: 'Hack Club', detail: 'slack_announcement' });
		expect(await sourceOf('ann')).toMatchObject({ group: 'Hack Club', detail: 'announcements_email' });
		expect(await sourceOf('cyd')).toMatchObject({ group: 'AI search', detail: 'chatgpt.com' });
		expect(await sourceOf('dia')).toMatchObject({ group: 'Hack Club', detail: 'slack' });
		expect(await sourceOf('eda')).toMatchObject({ group: 'Search', detail: 'google' });
		expect(await sourceOf('fin')).toMatchObject({ group: 'Unknown', detail: null });
		expect(await sourceOf('gus')).toMatchObject({ group: 'Search', detail: 'google' });
		expect(await sourceOf('hal')).toMatchObject({ group: 'Unknown', detail: null });
		expect(await sourceOf('ike')).toMatchObject({ group: 'Search', detail: 'brave' });
		expect(await sourceOf('jud')).toMatchObject({ group: 'Unknown', detail: null });
	});

	test("a tag we know beats an AI tool's utm, but not an AI tool that sent them", async () => {
		await arrive('kai', '/?ref=hack-club-explore&utm_source=chatgpt.com');
		await arrive('lou', '/?ref=slack_announcement', 'https://chatgpt.com/');
		expect(await sourceOf('kai')).toMatchObject({ group: 'CodeAI', detail: 'hack-club-explore' });
		expect(await sourceOf('lou')).toMatchObject({ group: 'AI search', detail: 'chatgpt.com' });
	});

	test('links followed after the first login never add to or mix with how they found us', async () => {
		const mixed = await arrive('mia', '/?ref=madeup');
		await mixed.get('/?utm_source=chatgpt.com');
		await mixed.logIn({ email: 'mia@example.com' });
		const late = await arrive('ned', '/');
		await late.get('/?ref=announcements_email');
		await late.logIn({ email: 'ned@example.com' });
		expect(await sourceOf('mia')).toMatchObject({ group: 'Unknown', detail: null });
		expect(await sourceOf('ned')).toMatchObject({ group: 'Unknown', detail: null });
	});

	test("CodeAI gets anything tagged with their name, even tags and placements we haven't seen", async () => {
		await arrive('ivy', '/?ref=hourofai-newsletter&utm_medium=surprise');
		await arrive('joy', '/?utm_source=Code.org_email');
		expect(await sourceOf('ivy')).toMatchObject({ group: 'CodeAI', detail: 'hourofai-newsletter' });
		expect(await sourceOf('joy')).toMatchObject({ group: 'CodeAI', detail: 'code.org_email' });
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
