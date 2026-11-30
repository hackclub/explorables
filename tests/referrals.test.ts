import { describe, expect, test } from 'vitest';
import { Browser } from './helpers/browser.ts';
import { allSignups } from './helpers/db.ts';

describe('wildcard referral links', () => {
	test('a one-word path redirects to the landing page with it as ref', async () => {
		const page = await new Browser().get('/codeai');
		expect(page.status).toBe(302);
		expect(page.location).toBe('/?ref=codeai');
	});

	test('the code is lowercased and other parameters are kept', async () => {
		const page = await new Browser().get('/CodeAI?utm_medium=story&ref=other');
		expect(page.location).toBe('/?utm_medium=story&ref=codeai');
	});

	test('a signup after following one records the code and its utm, from the cookie alone', async () => {
		const browser = new Browser();
		const link = await browser.get('/codeai?utm_campaign=launch');
		await browser.get(link.location ?? '');
		expect((await browser.post('/?/rsvp', { email: 'ada@example.com' })).status).toBe(200);
		const [signup] = await allSignups();
		expect([signup.ref, signup.utmCampaign]).toEqual(['codeai', 'launch']);
	});

	test('/edu goes to the Educator Guide, keeping its parameters', async () => {
		const page = await new Browser().get('/edu?utm_source=codeai');
		expect(page.status).toBe(302);
		expect(page.location).toBe('/educator-guide?utm_source=codeai');
	});

	test('pages, the stickers panel and longer paths are not codes', async () => {
		const browser = new Browser();
		expect((await browser.get('/stickers')).status).toBe(200);
		expect((await browser.get('/educator-guide')).status).toBe(200);
		expect((await browser.get('/up')).status).toBe(200);
		expect((await browser.get('/a/b')).status).toBe(404);
		expect((await browser.get('/wp-login.php')).status).toBe(404);
	});
});
