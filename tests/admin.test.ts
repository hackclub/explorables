import { describe, expect, test } from 'vitest';
import { Browser } from './helpers/browser.ts';
import { createSignup, findSignup } from './helpers/db.ts';

describe('/admin', () => {
	test('logged out gets the login button; a non-admin gets a 403', async () => {
		const browser = new Browser();
		const page = await browser.get('/admin');
		expect(page.status).toBe(401);
		expect(page.all("form[action='/auth/hackclub'] input[name=origin][value='/admin']")).toHaveLength(1);

		await browser.logIn({ slackId: 'UNOTADMIN' });
		expect((await browser.get('/admin')).status).toBe(403);
	});

	test('an RSVP (just an email) has no project link', async () => {
		await createSignup({ projectUrl: '', projectLab: '', projectId: '' });
		const browser = new Browser();
		await browser.logInAsAdmin();
		const page = await browser.get('/admin');
		expect(page.texts('tbody tr td:nth-child(3)')).toEqual(['-']);
		expect(page.all('tbody a')).toHaveLength(0);
	});

	test('admins see the signups, newest first', async () => {
		await createSignup({ createdAt: new Date('2026-11-20T12:00:00Z') });
		await createSignup({ firstName: 'Grace', email: 'grace@example.com', ref: 'hourofai' });
		const browser = new Browser();
		await browser.logInAsAdmin();
		const page = await browser.get('/admin');
		expect(page.status).toBe(200);
		expect(page.texts('h1')).toEqual(['Signups (2)']);
		expect(page.texts('tbody tr td:nth-child(2)')).toEqual(['grace@example.com', 'ada@example.com']);
		expect(page.texts('tbody tr td:nth-child(5)')).toEqual(['hourofai', '-']);
		expect(page.texts('tbody tr:last-child time')).toEqual(['2026-11-20 12:00 UTC']);
	});

	test('admins see the workshop signups too', async () => {
		const teacher = new Browser();
		await teacher.post('/educator-workshop', {
			first_name: 'Grace',
			last_name: 'Hopper',
			email: 'grace@example.edu',
			school: 'Burlington High',
			role: 'CS teacher'
		});
		const browser = new Browser();
		await browser.logInAsAdmin();
		const page = await browser.get('/admin');
		expect(page.texts('h2')).toContain('Workshop signups (1)');
		expect(page.texts('.workshop-signups tbody td').slice(1)).toEqual([
			'Grace Hopper',
			'grace@example.edu',
			'Burlington High',
			'CS teacher',
			'-'
		]);
	});

	test('admins can exclude a signup from stats and count it again', async () => {
		const signup = await createSignup();
		const browser = new Browser();
		await browser.logInAsAdmin();
		const checkbox = async () => (await browser.get('/admin')).all('input[name=excluded]')[0]?.hasAttribute('checked');
		expect(await checkbox()).toBe(false);

		await browser.post('/admin?/exclude', { id: signup.id, excluded: 'on' });
		expect(await checkbox()).toBe(true);
		expect((await findSignup(signup.id)).excludedFromStats).toBe(true);

		await browser.post('/admin?/exclude', { id: signup.id });
		expect((await findSignup(signup.id)).excludedFromStats).toBe(false);

		const outsider = new Browser();
		await outsider.logIn({ slackId: 'UNOTADMIN' });
		expect((await outsider.post('/admin?/exclude', { id: signup.id, excluded: 'on' })).status).toBe(403);
		expect((await findSignup(signup.id)).excludedFromStats).toBe(false);
	});
});
