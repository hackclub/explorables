import { describe, expect, test } from 'vitest';
import { Browser } from './helpers/browser.ts';
import { createSignup } from './helpers/db.ts';

describe('/admin', () => {
	test('logged out gets the login button; a non-admin gets a 403', async () => {
		const browser = new Browser();
		const page = await browser.get('/admin');
		expect(page.status).toBe(401);
		expect(page.all("form[action='/auth/hackclub'] input[name=origin][value='/admin']")).toHaveLength(1);

		await browser.logIn({ slackId: 'UNOTADMIN' });
		expect((await browser.get('/admin')).status).toBe(403);
	});

	test('admins see the signups, newest first', async () => {
		await createSignup({ createdAt: new Date('2026-11-20T12:00:00Z') });
		await createSignup({ firstName: 'Grace', email: 'grace@example.com', ref: 'hourofai' });
		const browser = new Browser();
		await browser.logInAsAdmin();
		const page = await browser.get('/admin');
		expect(page.status).toBe(200);
		expect(page.texts('h1')).toEqual(['Signups (2)']);
		expect(page.texts('tbody tr td:nth-child(2)')).toEqual(['Grace', 'Ada']);
		expect(page.texts('tbody tr td:nth-child(6)')).toEqual(['hourofai', '-']);
	});
});
