import { describe, expect, test } from 'vitest';
import { BARE, Browser } from './helpers/browser.ts';
import { createUser } from './helpers/db.ts';

describe('logging in', () => {
	test('logging in returns to the page it started from, and logging out ends it', async () => {
		await createUser('ada');
		const browser = new Browser();
		expect((await browser.logIn({ origin: '/admin' })).location).toBe('/admin');
		// the landing page has no account links
		expect((await browser.get('/signup')).texts('button')).toContain('Log out');

		expect((await browser.post('/logout')).location).toBe('/');
		expect((await browser.get('/signup')).texts('button')).not.toContain('Log out');
	});

	test('logging in without an account goes through welcome first', async () => {
		expect((await new Browser().logIn({ origin: '/explore' })).location).toBe('/welcome?next=%2Fexplore');
		expect((await new Browser().logIn({ origin: '/status' })).location).toBe('/status');
	});

	test("won't send you off-site after login", async () => {
		for (const origin of [
			'https://evil.example/',
			'//evil.example/',
			'/\\evil.example',
			'/\t/evil.example',
			'/.//evil.example'
		]) {
			expect((await new Browser().logIn({ origin })).location, origin).toBe('/status');
		}
	});

	test('/login shows the button, or goes straight on when logged in', async () => {
		const browser = new Browser();
		const page = await browser.get('/login?next=/admin');
		expect(page.all("form[action='/auth/hackclub'] input[name=origin][value='/admin']")).toHaveLength(1);
		await browser.logIn();
		expect((await browser.get('/login?next=/admin')).location).toBe('/admin');
	});

	test('/login ignores a next path that redirect() would read as off-site', async () => {
		const browser = new Browser();
		const page = await browser.get('/login?next=/%09/evil.example');
		expect(page.all("form[action='/auth/hackclub'] input[name=origin][value='/status']")).toHaveLength(1);
		await browser.logIn();
		expect((await browser.get('/login?next=/%09/evil.example')).location).toBe('/status');
		expect((await browser.get('/login?next=/.//evil.example')).location).toBe('/status');
	});

	test('cancelling on Hack Club Auth, or a failed login, says so', async () => {
		const browser = new Browser();
		let page = await browser.get('/auth/failure?message=access_denied');
		expect(page.status).toBe(200);
		expect(page.texts('p')).toContain('Login cancelled.');

		page = await browser.get('/auth/failure?message=invalid_credentials');
		expect(page.status).toBe(400);
		expect(page.texts('p')).toContain('Login failed.');
	});

	test("without Hack Club Auth credentials, says logging in isn't set up", async () => {
		const page = await new Browser(BARE).get('/login');
		expect(page.texts('p')).toContain("Logging in isn't set up yet.");
		expect(page.all("form[action='/auth/hackclub']")).toHaveLength(0);
	});

	test('starting a login takes a POST', async () => {
		expect((await new Browser().get('/auth/hackclub')).status).toBe(405);
	});
});
