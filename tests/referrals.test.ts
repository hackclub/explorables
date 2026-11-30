import { describe, expect, test } from 'vitest';
import { Browser } from './helpers/browser.ts';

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

	test('pages, the stickers panel and longer paths are not codes', async () => {
		const browser = new Browser();
		expect((await browser.get('/stickers')).status).toBe(200);
		expect((await browser.get('/educator-guide')).status).toBe(200);
		expect((await browser.get('/up')).status).toBe(200);
		expect((await browser.get('/a/b')).status).toBe(404);
		expect((await browser.get('/wp-login.php')).status).toBe(404);
	});
});
