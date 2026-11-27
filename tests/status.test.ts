import { describe, expect, test } from 'vitest';
import { Browser } from './helpers/browser.ts';
import { createSignup, findSignup, PROJECT } from './helpers/db.ts';

describe('/status', () => {
	test('logged out, it offers the Hack Club login', async () => {
		const page = await new Browser().get('/status');
		expect(page.all("form[action='/auth/hackclub'] input[name=origin][value='/status']")).toHaveLength(1);
	});

	test('logging in links the signup by email and shows it', async () => {
		const signup = await createSignup();
		const browser = new Browser();
		const back = await browser.logIn({ email: 'ada@example.com', sub: 'hca-ada' });
		expect(back.location).toBe('/status');
		const page = await browser.follow(back);
		expect(page.texts('h2')).toContain("You're on the waitlist");
		expect(page.texts('li').join('\n')).toMatch(/Stickers: not requested/);
		expect((await findSignup(signup.id)).hcaSub).toBe('hca-ada');
	});

	test('an account with no signup is told so', async () => {
		const browser = new Browser();
		const page = await browser.follow(await browser.logIn({ email: 'nobody@example.com' }));
		expect(page.texts('p').join('\n')).toMatch(/No signup for/);
	});

	test('edits save, and a bad edit re-renders without saving', async () => {
		const signup = await createSignup();
		const browser = new Browser();
		await browser.logIn();
		let page = await browser.post('/status', { first_name: 'Adaline', project_link: PROJECT, city: '' });
		expect(page.location).toBe('/status?saved=1');
		expect((await findSignup(signup.id)).firstName).toBe('Adaline');

		page = await browser.post('/status', { first_name: '', project_link: PROJECT });
		expect(page.status).toBe(422);
		expect(page.texts('#signup_first_name_error')).toEqual(['Enter your first name.']);
		expect((await findSignup(signup.id)).firstName).toBe('Adaline');
	});

	test('editing after the session ends is a 401', async () => {
		expect((await new Browser().post('/status', { first_name: 'X' })).status).toBe(401);
	});
});
