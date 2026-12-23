import { describe, expect, test } from 'vitest';
import { Browser } from './helpers/browser.ts';
import {
	activeDays,
	addAuthor,
	addShip,
	createProject,
	createSignup,
	createUser,
	findShips,
	findSignup,
	findUser,
	sourceOfId
} from './helpers/db.ts';

async function admin() {
	const browser = new Browser();
	await browser.logInAsAdmin();
	return browser;
}

describe('/admin', () => {
	test('a script with ADMIN_KEY acts as the admin it belongs to, and nothing else does', async () => {
		const ada = await createUser('ada');
		const project = await createProject(ada.id, { title: 'Knots', approvedAt: null });
		await addShip(project.id, { hoursSpent: 4 });
		const review = `/projects/${project.publicId}?/review`;
		const sendBack = { decision: 'sent_back', reason: 'The play link is broken.' };
		const key = 'UADMIN1:test-only-admin-key-0123456789abcdef';
		const script = new Browser();
		const as = (authorization: string) => ({ accept: 'application/json', authorization });

		const orga = await admin();
		expect((await script.get('/admin/people', as(`Bearer ${key}`))).status).toBe(401);
		await orga.post('/welcome', { username: 'orga', talk_about: 'knots' });

		for (const wrong of ['', 'Bearer ', key, `Bearer ${key}x`, 'Bearer UADMIN1']) {
			expect((await script.get('/admin/people', as(wrong))).status, wrong).toBe(401);
			expect((await script.post(review, sendBack, as(wrong))).status, wrong).toBe(403);
		}
		expect((await findShips(project.id))[0].decision).toBeNull();

		const sent = await script.post(review, sendBack, as(`Bearer ${key}`));
		expect(JSON.parse(sent.text)).toMatchObject({ type: 'success' });
		expect(sent.headers.getSetCookie()).toEqual([]);
		expect((await findShips(project.id))[0]).toMatchObject({
			decision: 'sent_back',
			reason: 'The play link is broken.',
			reviewedBy: (await findUser('orga')).id
		});
		expect((await script.get('/admin/people')).status).toBe(401);
	});

	test('logged out gets the login button; a non-admin gets a 403, pages and actions alike', async () => {
		const browser = new Browser();
		const page = await browser.get('/admin/people');
		expect(page.status).toBe(401);
		expect(page.all("form[action='/auth/hackclub'] input[name=next][value='/admin/people']")).toHaveLength(1);

		await browser.logIn({ slackId: 'UNOTADMIN' });
		for (const path of ['/admin', '/admin/projects', '/admin/people', '/admin/teachers']) {
			expect((await browser.get(path)).status, path).toBe(403);
		}
		const rsvp = await createSignup();
		expect((await browser.post('/admin/people?/test', { id: rsvp.id, on: 'on' })).status).toBe(403);
		expect((await findSignup(rsvp.id)).isTest).toBe(false);
	});

	test('the overview counts people and projects, and where they came from', async () => {
		await createSignup({ email: 'rsvp@example.com', ref: 'hourofai' });
		await createSignup({ email: 'test@example.com', isTest: true });
		// people are the RSVP, ada, bob, and the admin's own login
		const ada = await createUser('ada', { email: 'ada@example.com', ref: 'hourofai' });
		await createProject(ada.id, { approvedAt: null });
		const shipped = await createProject(ada.id);
		await addShip(shipped.id);
		const bob = await createUser('bob', { email: 'bob@example.com' });
		await addAuthor(shipped.id, bob.id);

		const page = await (await admin()).get('/admin');
		const count = (label: string) =>
			page
				.texts('.admin-counts tr')
				.find((row) => row.startsWith(label))
				?.slice(label.length);
		expect([
			count('Everyone'),
			count("RSVP'd, never logged in"),
			count('Finished welcome'),
			count('Drafts'),
			count('Awaiting review'),
			count('Teams of 2'),
			count('People on a team')
		]).toEqual(['4', '1', '2', '1', '1', '1', '2']);
		expect(page.texts('.admin-sources tbody tr')).toEqual(expect.arrayContaining(['CodeAI210', 'Hour of AI site210']));
	});

	test('anyone logged in who loads a page is active in the last 24 hours and that Eastern day, counted once', async () => {
		const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
		const browser = new Browser();
		await browser.logIn({ email: 'eve@example.com' });
		await browser.get('/');
		await browser.get('/welcome');
		expect(await activeDays('eve@example.com', 1)).toEqual([today]);

		const page = await (await admin()).get('/admin');
		const count = (label: string) =>
			Number(
				page
					.texts('.admin-counts tr')
					.find((row) => row.startsWith(label))
					?.slice(label.length)
			);
		expect(count('Last 24 hours')).toBeGreaterThanOrEqual(1);
		expect(count('Today (ET)')).toBeGreaterThanOrEqual(1);
		expect(count('Yesterday (ET)')).toBe(0);
	});

	test('projects are listed by where they are, oldest awaiting review first', async () => {
		const ada = await createUser('ada');
		await createProject(ada.id, { title: 'Draft', approvedAt: null });
		const later = await createProject(ada.id, { title: 'Later' });
		await addShip(later.id, { createdAt: new Date('2026-12-16T12:00:00Z') });
		const sooner = await createProject(ada.id, { title: 'Sooner' });
		await addShip(sooner.id, { createdAt: new Date('2026-12-16T10:00:00Z') });
		const done = await createProject(ada.id, { title: 'Done' });
		await addShip(done.id, { decision: 'approved', tokens: 3, reviewedAt: new Date() });

		const browser = await admin();
		expect((await browser.get('/admin/projects')).texts('.review-title')).toEqual(['Sooner', 'Later']);
		expect((await browser.get('/admin/projects?show=drafts')).texts('.review-title')).toEqual(['Draft']);
		const reviewed = await browser.get('/admin/projects?show=reviewed');
		expect(reviewed.texts('.review-meta')[0]).toContain('3 tokens');
	});

	test('people can be found, marked as tests, made pioneers, and given a source by hand', async () => {
		const rsvp = await createSignup({ email: 'rsvp@example.com', ref: 'hourofai' });
		const ada = await createUser('ada', { email: 'ada@example.com', slackId: 'UADA' });
		const browser = await admin();

		expect((await browser.get('/admin/people?q=UADA')).texts('.admin-people tbody td:nth-child(2)')).toEqual([
			'ada@example.com'
		]);
		expect((await browser.get('/admin/people?show=rsvps')).texts('.admin-people tbody td:nth-child(2)')).toEqual([
			'rsvp@example.com'
		]);

		await browser.post('/admin/people?/test', { id: rsvp.id, on: 'on' });
		expect((await findSignup(rsvp.id)).isTest).toBe(true);
		expect((await browser.get('/admin/people?q=example')).texts('.admin-people tbody td:nth-child(2)')).toEqual([
			'ada@example.com'
		]);
		await browser.post('/admin/people?/test', { id: rsvp.id });
		expect((await findSignup(rsvp.id)).isTest).toBe(false);

		const searched = await browser.get('/admin/people?show=welcomed&q=ada');
		expect(searched.all('form[action="?show=welcomed&q=ada&/pioneer"]')).toHaveLength(1);
		await browser.post('/admin/people?show=welcomed&q=ada&/pioneer', { id: ada.id, on: 'on' });
		expect((await findUser('ada')).pioneerAt).toBeInstanceOf(Date);
		await browser.post('/admin/people?/pioneer', { id: ada.id });
		expect((await findUser('ada')).pioneerAt).toBeNull();

		await browser.post('/admin/people?/source', { id: rsvp.id, source: 'codeai|home_page_special_banner' });
		expect(await sourceOfId(rsvp.id)).toEqual({ ref: 'hourofai', source: 'codeai' });
		expect((await browser.get('/admin/people?q=rsvp')).texts('.admin-source')).toEqual([
			'CodeAI / code.org / Homepage banner (set by hand)'
		]);
		await browser.post('/admin/people?/source', { id: rsvp.id, source: 'unknown' });
		expect(await sourceOfId(rsvp.id)).toEqual({ ref: 'hourofai', source: null });
		await browser.post('/admin/people?/source', { id: rsvp.id, source: 'auto' });
		expect(await sourceOfId(rsvp.id)).toEqual({ ref: 'hourofai', source: 'hourofai' });
		expect((await findSignup(rsvp.id)).ref).toBe('hourofai');
	});

	test('people come a hundred to a page, newest first', async () => {
		for (let i = 0; i < 101; i++) await createSignup({ email: `rsvp${String(i).padStart(3, '0')}@example.com` });
		const browser = await admin();
		const first = await browser.get('/admin/people?show=rsvps');
		expect(first.all('.admin-people tbody tr')).toHaveLength(100);
		expect(first.all('.admin-pages a[href="/admin/people?show=rsvps&page=2"]')).toHaveLength(1);
		const second = await browser.get('/admin/people?show=rsvps&page=2');
		expect(second.all('.admin-people tbody tr')).toHaveLength(1);
		expect(second.all('.admin-pages a[href="/admin/people?show=rsvps"]')).toHaveLength(1);
	});

	test('an admin can log someone out of every device', async () => {
		const ada = new Browser();
		await ada.logIn({ email: 'ada@example.com' });
		await ada.post('/welcome', { username: 'ada', talk_about: 'knots' });
		expect((await ada.get('/settings')).status).toBe(200);

		const browser = await admin();
		await browser.post('/admin/people?/logout', { id: (await findUser('ada')).id });
		expect((await ada.get('/settings')).location).toBe('/login?next=%2Fsettings');
	});

	test('admins see the workshop signups', async () => {
		const teacher = new Browser();
		await teacher.post('/educator-workshop', {
			first_name: 'Grace',
			last_name: 'Hopper',
			email: 'grace@example.edu',
			school: 'Burlington High',
			role: 'CS teacher'
		});
		const page = await (await admin()).get('/admin/teachers');
		expect(page.texts('h1')).toEqual(['Workshop signups (1)']);
		expect(page.texts('.workshop-signups tbody td').slice(1)).toEqual([
			'Grace Hopper',
			'grace@example.edu',
			'Burlington High',
			'CS teacher',
			'-'
		]);
	});
});
