import { execFileSync } from 'node:child_process';
import { describe, expect, test } from 'vitest';
import { BARE, Browser } from './helpers/browser.ts';
import {
	addShip,
	allProjects,
	approve,
	claimRows,
	createProject,
	createSignup,
	createSlackUser,
	createUser,
	dropWelcomeDraft,
	findLogin,
	findProject,
	findShips,
	findSignup,
	findUser,
	makePioneer,
	peopleCount,
	setHackatime,
	sizeRows,
	viewRows
} from './helpers/db.ts';

// the smallest valid PNG
const PNG = new Blob(
	[
		Buffer.from(
			'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
			'base64'
		)
	],
	{ type: 'image/png' }
);
const FIELDS = {
	title: 'Why is toast brown?',
	play_url: 'https://ada.github.io/toast/',
	source_url: 'https://github.com/ada/toast',
	description: 'Maillard!',
	inspiration: 'I burnt some toast.'
};
const DECLARED = { hours_spent: '6', ai_declaration: 'Copilot for the CSS.' };
const ADDRESS = {
	ship_name: 'Ada L.',
	phone: '+1 802 555 0100',
	address_line1: '15 Falls Rd',
	city: 'Shelburne',
	state: 'VT',
	postal_code: '05482',
	country: 'USA'
};

async function editFields(browser: Browser, path: string) {
	for (const field of ['play_url', 'source_url', 'description', 'inspiration'] as const) {
		expect((await browser.post(`${path}?/edit`, { field, [field]: FIELDS[field] })).status).toBe(200);
	}
}

// logged in with a username picked, and early access to shipping unless `pioneer` is false
async function explorer(username = 'ada', { pioneer = true } = {}) {
	const browser = new Browser();
	await browser.logIn({ email: `${username}@example.com` });
	await browser.post('/welcome', { username, talk_about: 'knots' });
	await dropWelcomeDraft(username);
	if (pioneer) await makePioneer(username);
	return browser;
}

describe('accounts', () => {
	test('the account menu links admins to admin, and nobody else', async () => {
		const ada = await explorer();
		expect((await ada.get('/explore')).all('.platform-menu a[href="/admin"]')).toHaveLength(0);
		const admin = new Browser();
		await admin.logInAsAdmin();
		await admin.post('/welcome', { username: 'boss', talk_about: 'knots' });
		expect((await admin.get('/explore')).all('.platform-menu a[href="/admin"]')).toHaveLength(1);
	});

	test('making a project sends you through login and picking a username', async () => {
		const browser = new Browser();
		expect((await browser.get('/projects/new')).location).toBe('/login?next=%2Fprojects%2Fnew');
		await browser.logIn();
		expect((await browser.get('/projects/new')).location).toBe('/welcome?next=%2Fprojects%2Fnew');
		const draft = (await browser.post('/welcome?next=%2Fprojects%2Fnew', { username: 'ada', talk_about: 'knots' }))
			.location;
		expect(draft).toMatch(/^\/projects\/[a-z0-9]{8}$/);
		expect((await browser.get(draft ?? '')).texts('h1')).toEqual(['knots']);
	});

	test('every login is kept, and finishing welcome makes it an account', async () => {
		const browser = new Browser();
		await browser.logIn({ email: 'Ada@Example.com', slackId: 'UADA' });
		const login = await findLogin('hca-Ada@Example.com');
		expect(login).toMatchObject({ username: null, welcomedAt: null, email: 'ada@example.com', slackId: 'UADA' });
		expect(await peopleCount()).toBe(0);
		expect((await browser.get('/projects/new')).location).toBe('/welcome?next=%2Fprojects%2Fnew');

		await browser.post('/welcome', { username: 'ada', talk_about: 'knots' });
		const account = await findLogin('hca-Ada@Example.com');
		expect(account).toMatchObject({ id: login.id, username: 'ada', createdAt: login.createdAt });
		expect(account.welcomedAt).toBeInstanceOf(Date);
		expect(await peopleCount()).toBe(1);
	});

	test('a login keeps the name, birthdate and verification Hack Club Auth sends', async () => {
		const browser = new Browser();
		await browser.logIn({
			claims: {
				family_name: 'Lovelace',
				birthdate: '2010-12-10',
				verification_status: 'verified',
				ysws_eligible: 'true'
			}
		});
		await browser.post('/welcome', { username: 'ada', talk_about: 'knots' });
		expect(await findLogin('hca-ada@example.com')).toMatchObject({
			firstName: 'Ada',
			lastName: 'Lovelace',
			birthdate: '2010-12-10',
			verificationStatus: 'verified',
			yswsEligible: true
		});
	});

	test('a dead invite link still asks the topic question, so they get their own draft', async () => {
		const browser = new Browser();
		await browser.logIn();
		const page = await browser.get('/welcome?next=%2Fjoin%2Fabc');
		expect(page.texts('.welcome-invite-problem')).toEqual(['That invite link no longer works.']);
		expect(page.all('#talk_about')).toHaveLength(1);
		const draft = await browser.post('/welcome?next=%2Fjoin%2Fabc', { username: 'cyd', talk_about: 'knots' });
		expect(draft.location).toMatch(/^\/projects\//);
	});

	test('picking a taken username offers a free one before you submit', async () => {
		await createUser('marbles');
		const browser = new Browser();
		await browser.logIn();
		const check = async (name: string) => JSON.parse((await browser.get(`/welcome/username?name=${name}`)).text);
		expect(await check('marbles')).toEqual({ problem: 'That username is taken.', suggestion: 'marbles2' });
		expect(await check('pebbles')).toEqual({ problem: null, suggestion: null });
		expect((await new Browser().get('/welcome/username?name=marbles')).status).toBe(401);
	});

	test('the browser can send its errors to the server logs, logged in or not', async () => {
		const sent = await new Browser().postJson('/client-errors', {
			where: 'comments',
			message: 'TypeError: boom',
			path: '/x'
		});
		expect(sent.status).toBe(204);
	});

	test('usernames are unique regardless of case', async () => {
		await createUser('Orpheus');
		const browser = new Browser();
		await browser.logIn();
		const page = await browser.post('/welcome', { username: 'orpheus', talk_about: 'knots' });
		expect(page.status).toBe(400);
		expect(page.texts('#username_error')).toEqual(['That username is taken.']);
		expect((await browser.post('/welcome', { username: 'a b', talk_about: 'knots' })).status).toBe(400);
	});

	test('a profile URL with a Slack ID goes to their profile, and no username can look like one', async () => {
		await createUser('ada', { slackId: 'U0ADA12345' });
		expect((await new Browser().get('/users/U0ADA12345')).location).toBe('/users/ada');
		expect((await new Browser().get('/users/u0ada12345')).location).toBe('/users/ada');
		expect((await new Browser().get('/users/U0NOBODY99')).status).toBe(404);

		const browser = new Browser();
		await browser.logIn({ email: 'bo@example.com' });
		const page = await browser.post('/welcome', { username: 'U0BO123456', talk_about: 'knots' });
		expect(page.status).toBe(400);
		expect(await findUser('U0BO123456')).toBeUndefined();
	});

	test('public profile edits and private shipping saves do not overwrite each other', async () => {
		const browser = await explorer();
		expect((await browser.post('/settings?/shipping', ADDRESS)).status).toBe(200);
		expect((await browser.post('/users/ada?/edit', { field: 'bio', bio: 'I like engines.' })).status).toBe(200);
		expect((await browser.post('/users/ada?/edit', { field: 'location', location: 'London' })).status).toBe(200);
		const saved = await browser.post('/users/ada?/edit', { field: 'username', username: 'ada_l' });
		expect(saved.location).toBe('/users/ada_l');
		const profile = await new Browser().follow(saved);
		expect(profile.texts('h1')).toEqual(['ada_l']);
		expect(profile.texts('.bio')).toEqual(['I like engines.']);
		expect(profile.texts('.profile-text p')).toContain('London');
		expect(profile.text).not.toContain(ADDRESS.address_line1);
		expect(profile.all('form[action="?/edit"]')).toHaveLength(0);
		expect((await browser.get('/users/ada_l')).all('input[name=address_line1]')).toHaveLength(0);
		const settings = await browser.get('/settings');
		expect(settings.all('input[name=username]')).toHaveLength(0);
		expect(settings.all(`input[name=address_line1][value="${ADDRESS.address_line1}"]`)).toHaveLength(1);
		expect((await browser.post('/settings?/shipping', { ...ADDRESS, city: 'Burlington' })).status).toBe(200);
		expect((await browser.get('/users/ada_l')).texts('.profile-text p')).toContain('London');
	});

	test('a bio written in the composer keeps its formatting, and links its urls and mentions', async () => {
		await createUser('bo', { slackId: 'U0BO123456' });
		await createSlackUser('U0SLACKONLY', 'cy');
		const browser = await explorer();
		const blocks = [
			{
				type: 'rich_text',
				elements: [
					{
						type: 'rich_text_section',
						elements: [
							{ type: 'text', text: 'I tie ' },
							{ type: 'text', text: 'knots', style: { bold: true } },
							{ type: 'text', text: ', see https://example.com/knots, ' },
							{ type: 'user', user_id: 'U0BO123456' },
							{ type: 'text', text: ' and ' },
							{ type: 'user', user_id: 'U0SLACKONLY' }
						]
					}
				]
			}
		];
		await browser.post('/users/ada?/edit', {
			field: 'bio',
			bio: 'I tie *knots*, see https://example.com/knots.',
			bio_blocks: JSON.stringify(blocks)
		});
		const profile = await new Browser().get('/users/ada');
		expect(profile.texts('.bio b')).toEqual(['knots']);
		expect(profile.all('.bio a[href="https://example.com/knots"]')).toHaveLength(1);
		expect(profile.all('.bio a[href="/users/bo"]')).toHaveLength(1);
		expect(profile.all('.bio a[href="https://hackclub.slack.com/team/U0SLACKONLY"][target="_blank"]')).toHaveLength(1);
		expect((await findUser('ada')).bioBlocks).not.toBeNull();

		await browser.post('/users/ada?/edit', { field: 'bio', bio: 'Plain now.', bio_blocks: '[{"type":"section"}]' });
		expect(await findUser('ada')).toMatchObject({ bio: 'Plain now.', bioBlocks: null });
		expect((await new Browser().get('/users/ada')).texts('.bio')).toEqual(['Plain now.']);
	});

	test('only you can change your featured project, and it must be shipped by your team', async () => {
		const ada = await explorer();
		const ben = await explorer('ben');
		const { id } = await findUser('ada');
		const older = await createProject(id, { title: 'Old one', approvedAt: new Date('2026-12-01') });
		await createProject(id, { title: 'New one', approvedAt: new Date('2026-12-02') });
		const draft = await createProject(id, { title: 'Still a draft', approvedAt: null });
		const payload = { field: 'featured', featured: older.publicId };
		expect((await ben.post('/users/ada?/edit', payload)).status).toBe(403);
		expect((await ada.post('/users/ada?/edit', { ...payload, featured: draft.publicId })).status).toBe(400);
		expect((await ada.post('/users/ada?/edit', payload)).status).toBe(200);
		expect((await ben.get('/users/ada')).texts('.featured strong')).toEqual(['Old one']);
	});

	test('your signup is in settings, and /status redirects there', async () => {
		const signup = await createSignup();
		const browser = await explorer();
		expect((await browser.get('/status')).headers.get('location')).toBe('/settings#signup');
		const saved = await browser.post('/settings?/signup', {
			project_link: signup.projectUrl,
			address_line1: '15 Falls Rd',
			city: 'Shelburne',
			state: 'VT',
			postal_code: '05482',
			country: 'USA'
		});
		expect(saved.status).toBe(200);
		expect((await findSignup(signup.id)).addressLine1).toBe('15 Falls Rd');
	});
});

describe('projects', () => {
	test('only pioneers can ship until shipping opens, and admins make them', async () => {
		const browser = await explorer('ada', { pioneer: false });
		const path = (await browser.post('/projects/new', { title: FIELDS.title })).location ?? '';
		await editFields(browser, path);
		await browser.postFiles(`${path}?/edit`, { field: 'thumbnail', thumbnail: PNG });
		const draft = await browser.get(path);
		expect(draft.texts('.step-note')).toEqual(['Shipping is coming soon.']);
		expect(draft.all('form[action="?/ship"]')).toHaveLength(0);
		expect((await browser.post(`${path}?/ship`, DECLARED)).status).toBe(403);
		expect((await browser.post('/users/ada?/pioneer', { on: 'true' })).status).toBe(403);
		expect((await findUser('ada')).pioneerAt).toBeNull();

		const admin = new Browser();
		await admin.logInAsAdmin();
		await admin.post('/welcome', { username: 'admin', talk_about: 'knots' });
		expect((await admin.get('/users/ada')).texts('.admin-menu button')).toEqual(['Give pioneer access']);
		await admin.post('/users/ada?/pioneer', { on: 'true' });
		expect((await admin.get('/users/ada')).texts('.admin-menu button')).toEqual(['Remove pioneer access']);
		expect((await new Browser().get('/users/ada')).all('.admin-menu')).toHaveLength(0);

		expect((await browser.get(path)).all('form[action="?/ship"]')).toHaveLength(1);
		expect((await browser.post(`${path}?/ship`, DECLARED)).status).toBe(200);
		expect(await findShips((await allProjects())[0].id)).toHaveLength(1);
	});

	test('shipping asks first and waits for review in private; sent back, it ships again; approved, it goes public', async () => {
		const browser = await explorer();
		const path = (await browser.post('/projects/new', { title: FIELDS.title })).location ?? '';
		await editFields(browser, path);
		await browser.postFiles(`${path}?/edit`, { field: 'thumbnail', thumbnail: PNG });
		expect((await browser.get(path)).all('dialog.ship-dialog form[action="?/ship"]')).toHaveLength(1);

		const noHours = await browser.post(`${path}?/ship`, { ...DECLARED, hours_spent: '0' });
		expect(noHours.texts('.draft [role=alert]')).toEqual(['Add your hours spent.']);
		const noAi = await browser.post(`${path}?/ship`, { ...DECLARED, ai_declaration: ' ' });
		expect(noAi.texts('.draft [role=alert]')).toEqual(['Say how you used AI.']);

		await browser.post(`${path}?/ship`, DECLARED);
		const project = (await allProjects())[0];
		const ada = await findUser('ada');
		expect(
			(await findShips(project.id)).map((ship) => [ship.shippedBy, ship.decision, ship.hoursSpent, ship.aiDeclaration])
		).toEqual([[ada.id, null, 6, DECLARED.ai_declaration]]);

		const waiting = await browser.get(path);
		expect(waiting.texts('.draft-status strong')).toEqual(['Shipped!']);
		expect(waiting.all('.steps')).toHaveLength(0);
		expect(waiting.all('form[action="?/edit"]')).toHaveLength(0);
		const swapped = { field: 'play_url', play_url: 'https://example.com/other' };
		expect((await browser.post(`${path}?/edit`, swapped)).status).toBe(403);
		expect((await browser.postFiles(`${path}?/edit`, { field: 'thumbnail', thumbnail: PNG })).status).toBe(403);
		expect((await findProject(project.id)).playUrl).toBe(FIELDS.play_url);
		expect((await new Browser().get(path)).status).toBe(404);
		await browser.post(`${path}?/ship`, DECLARED);
		expect(await findShips(project.id)).toHaveLength(1);
		expect(
			(
				await browser.post(`${path}?/review`, {
					decision: 'approved',
					hours: '1',
					tokens: '3',
					technical_features: 'A slider',
					justification: 'Hackatime'
				})
			).status
		).toBe(403);

		const admin = new Browser();
		await admin.logInAsAdmin();
		expect((await admin.get(path)).all('.review-bar')).toHaveLength(0);
		const reviewing = await admin.get(`${path}?review`);
		expect(reviewing.texts('.review-facts span')).toEqual(['6h claimed']);
		expect(reviewing.texts('.review-title')).toEqual([FIELDS.title]);
		expect(reviewing.all('.review-url a').map((a) => a.getAttribute('href'))).toEqual([
			FIELDS.play_url,
			FIELDS.source_url
		]);
		expect(reviewing.texts('.review-column p')[2]).toBe(`AI: ${DECLARED.ai_declaration}`);
		expect((await browser.get(`${path}?review`)).all('.review-bar')).toHaveLength(0);
		expect((await admin.post(`${path}?/review`, { decision: 'sent_back', reason: ' ' })).status).toBe(400);
		await admin.post(`${path}?/review`, { decision: 'sent_back', reason: 'The play link is broken.' });
		expect((await findProject(project.id)).approvedAt).toBeNull();
		const back = await browser.get(path);
		expect(back.texts('.ship-sent-back')).toEqual(['Sent back: The play link is broken.']);
		expect(back.texts('.draft button[command=show-modal]')).toEqual(['Ship again']);
		expect(back.all('input[name=hours_spent]')[0].getAttribute('value')).toBe('6');
		expect(back.texts('textarea[name=ai_declaration]')).toEqual([DECLARED.ai_declaration]);
		expect(back.all('form[action="?/edit"]').length).toBeGreaterThan(0);
		expect((await browser.post(`${path}?/edit`, swapped)).status).toBe(200);
		await browser.post(`${path}?/edit`, { field: 'play_url', play_url: FIELDS.play_url });

		await browser.post(`${path}?/ship`, { ...DECLARED, comments: 'Fixed the play link.' });
		expect((await findShips(project.id)).map((ship) => [ship.decision, ship.comments])).toEqual([
			['sent_back', null],
			[null, 'Fixed the play link.']
		]);
		expect((await admin.get(`${path}?review`)).texts('.review-column p').slice(2, 4)).toEqual([
			`AI: ${DECLARED.ai_declaration}`,
			'Comments: Fixed the play link.'
		]);
		expect(
			(
				await admin.post(`${path}?/review`, {
					decision: 'approved',
					hours: 'x',
					tokens: '3',
					technical_features: 'A slider',
					justification: 'Hackatime'
				})
			).status
		).toBe(400);
		const unjustified = {
			decision: 'approved',
			hours: '1.5',
			tokens: '3',
			technical_features: 'A slider',
			justification: ' '
		};
		expect((await admin.post(`${path}?/review`, unjustified)).status).toBe(400);
		await admin.post(`${path}?/review`, {
			decision: 'approved',
			hours: '1.5',
			tokens: '3',
			technical_features: 'A slider',
			justification: 'Hackatime'
		});
		expect((await findShips(project.id)).at(-1)).toMatchObject({
			decision: 'approved',
			hours: 1.5,
			tokens: 3,
			technicalFeatures: 'A slider',
			justification: 'Hackatime',
			deflation: null
		});
		expect((await findProject(project.id)).approvedAt).not.toBeNull();
		const visitor = await new Browser().get(path);
		expect(visitor.status).toBe(200);
		expect(visitor.text).not.toContain(DECLARED.ai_declaration);
		expect(visitor.text).not.toContain('Fixed the play link.');
		expect((await admin.post(`${path}?/review`, { decision: 'sent_back', reason: 'Again.' })).status).toBe(404);
		expect((await browser.get(path)).texts('.approved-note')).toHaveLength(1);
	});

	test('admins flag shipped projects from the review bar, and the list filters and steps through them', async () => {
		const author = await explorer();
		const ada = await findUser('ada');
		const first = await createProject(ada.id, { title: 'Knots', approvedAt: null });
		const second = await createProject(ada.id, { title: 'Tides', approvedAt: null });
		await addShip(first.id, { hoursSpent: 4, createdAt: new Date(Date.now() - 60_000) });
		await addShip(second.id, { decision: 'sent_back', reason: 'Fix it.', createdAt: new Date(Date.now() - 30_000) });
		await addShip(second.id, { hoursSpent: 2 });
		const path = `/projects/${first.publicId}`;
		const admin = new Browser();
		await admin.logInAsAdmin();
		await admin.post('/welcome', { username: 'orga', talk_about: 'knots' });

		expect((await admin.post(`${path}?review&/flag`, { flag: ' !' })).status).toBe(400);
		await admin.post(`${path}?review&/flag`, { flag: 'Broken!' });
		await admin.post(`${path}?review&/flag`, { flag: 'broken' });
		await admin.post(`${path}?review&/note`, { note: 'Ask about the onions.\r\nLater.' });
		const page = await admin.get(`${path}?review`);
		expect(page.texts('.flag-box .flag-name')).toEqual(['broken']);
		const other = `/projects/${second.publicId}?review`;
		expect((await admin.get(other)).texts('.flag-offered button')).toEqual([]);
		const third = await createProject((await createUser('ben')).id, { title: 'Bread' });
		await admin.post(`/projects/${third.publicId}?review&/flag`, { flag: 'broken' });
		expect((await admin.get(other)).texts('.flag-offered button')).toEqual(['broken']);
		expect(page.all('#review-note')[0].textContent).toBe('Ask about the onions.\nLater.');
		expect(page.texts('.review-nav a')).toEqual(['Next', 'Back to list']);
		expect(page.texts('.review-off')).toEqual(['Previous']);
		expect(page.texts('.review-list a')).toEqual(['Tides']);
		expect(page.texts('.review-list li > span:first-child')).toEqual(['Shipped: 4h claimed', 'Started']);

		const [ship] = await findShips(first.id);
		const facts = async (hackatimeSeconds: number) => {
			await setHackatime(ship.id, hackatimeSeconds);
			return (await admin.get(`${path}?review=true`)).texts('.review-facts span');
		};
		expect(await facts(60)).toEqual(['4h claimed']);
		expect(await facts(5400)).toEqual(['4h claimed', '1.5h on Hackatime']);

		const list = (query: string) =>
			admin.get(`/admin/projects?show=review&${query}`).then((p) => p.texts('.review-title'));
		expect(await list('')).toEqual(['Knots', 'Tides']);
		expect(await list('sort=newest')).toEqual(['Tides', 'Knots']);
		expect(await list('has=broken')).toEqual(['Knots']);
		expect(await list('lacks=broken')).toEqual(['Tides']);
		expect(await list(`has=${encodeURIComponent('(none)')}`)).toEqual(['Tides']);
		expect(await list('q=tid')).toEqual(['Tides']);
		expect(await list('q=ada')).toEqual(['Knots', 'Tides']);
		expect(await list(`ids=${second.publicId}`)).toEqual(['Tides']);
		expect(await list(`ids=${second.publicId},${first.publicId}`)).toEqual(['Knots', 'Tides']);
		const picked = await admin.get(`${path}?review&show=review&ids=${first.publicId}`);
		expect(picked.texts('.review-position')).toEqual(['1 of 1']);
		const flagged = await admin.get(`${path}?review&show=review&lacks=broken`);
		expect(flagged.texts('.review-nav a')).toEqual(['Next', 'Back to list']);
		expect(flagged.texts('.review-position')).toEqual(['1 in list']);
		const next = await admin.get(`/projects/${second.publicId}?review&show=review&lacks=broken`);
		expect(next.texts('.review-nav a')).toEqual(['Back to list']);
		expect(next.texts('.review-position')).toEqual(['1 of 1']);
		expect(next.all('.review-nav a')[0].getAttribute('href')).toBe('/admin/projects?show=review&lacks=broken');

		expect((await author.post(`${path}?/flag`, { flag: 'fine' })).status).toBe(403);
		const own = await author.get(`${path}?review`);
		expect(own.all('.review-bar')).toHaveLength(0);
		expect(own.text).not.toContain('Ask about the onions');
		expect((await author.post(`${path}?/note`, { note: 'mine' })).status).toBe(403);
		expect((await author.get('/users/ada')).all('.every')).toHaveLength(0);
		const profile = await admin.get('/users/ada');
		expect(profile.texts('.every-title a')).toEqual(['Tides', 'Knots']);
		expect(profile.texts('.every-title span')).toEqual(['Awaiting review', 'Awaiting review']);

		const id = page.all('.flag-box input[name=id]')[0].getAttribute('value') ?? '';
		expect((await author.post(`${path}?/unflag`, { id })).status).toBe(403);
		await admin.post(`${path}?review&/unflag`, { id });
		expect((await admin.get(`${path}?review`)).all('.flag-pill')).toHaveLength(0);
	});

	test('each draft step keeps the date it was first added', async () => {
		const browser = await explorer();
		const path = (await browser.post('/projects/new', { title: FIELDS.title })).location ?? '';
		expect((await allProjects())[0]).toMatchObject({ playUrlAddedAt: null, thumbnailAddedAt: null });

		await editFields(browser, path);
		await browser.postFiles(`${path}?/edit`, { field: 'thumbnail', thumbnail: PNG });
		const [first] = await allProjects();
		expect(first.playUrlAddedAt).toBeInstanceOf(Date);
		expect(first.sourceUrlAddedAt).toBeInstanceOf(Date);
		expect(first.thumbnailAddedAt).toBeInstanceOf(Date);
		expect(first.descriptionAddedAt).toBeInstanceOf(Date);
		expect(first.inspirationAddedAt).toBeInstanceOf(Date);

		await browser.post(`${path}?/edit`, { field: 'play_url', play_url: '' });
		await browser.post(`${path}?/edit`, { field: 'thumbnail', remove: '1' });
		await editFields(browser, path);
		await browser.postFiles(`${path}?/edit`, { field: 'thumbnail', thumbnail: PNG });
		expect((await allProjects())[0]).toMatchObject({
			playUrlAddedAt: first.playUrlAddedAt,
			thumbnailAddedAt: first.thumbnailAddedAt
		});
	});

	test('a draft stays private until it ships with a thumbnail', async () => {
		const browser = await explorer();
		const draft = await browser.post('/projects/new', { title: FIELDS.title });
		const path = draft.location ?? '';
		expect(path).toMatch(/^\/projects\/[2-9a-hjkmnp-z]{8}$/);
		expect((await new Browser().get(path)).status).toBe(404);
		expect((await browser.get(path)).texts('.draft-status')).toEqual(['Draft. Only you can see it.']);

		await editFields(browser, path);
		const noThumbnail = await browser.post(`${path}?/ship`, DECLARED);
		expect(noThumbnail.status).toBe(400);
		expect(noThumbnail.texts('.draft [role=alert]')).toEqual([
			'Add a play link, source link, and thumbnail before shipping.'
		]);

		expect((await browser.postFiles(`${path}?/edit`, { field: 'thumbnail', thumbnail: PNG })).status).toBe(200);
		await browser.post(`${path}?/edit`, { field: 'thumbnail', remove: '1' });
		await browser.post(`${path}?/edit`, { field: 'source_url', source_url: '' });
		expect(await allProjects()).toMatchObject([{ thumbnailKey: null, sourceUrl: '' }]);
		await editFields(browser, path);
		await browser.postFiles(`${path}?/edit`, { field: 'thumbnail', thumbnail: PNG });
		expect((await browser.post(`${path}?/ship`, DECLARED)).status).toBe(200);
		const admin = new Browser();
		await admin.logInAsAdmin();
		await admin.post('/welcome', { username: 'organizer', talk_about: 'knots' });
		await dropWelcomeDraft('organizer');
		await admin.post(`${path}?/review`, {
			decision: 'approved',
			hours: '1',
			tokens: '1',
			technical_features: 'A slider',
			justification: 'Hackatime'
		});
		const [project] = await allProjects();
		expect(project.approvedAt).not.toBeNull();
		expect(project.thumbnailKey).toMatch(/^thumbnails\/[2-9a-hjkmnp-z]{8}-[0-9a-f]{12}\.webp$/);

		const explore = await new Browser().get('/explore');
		expect(explore.texts('.platform-card-title')).toContain('Why is toast brown?');
		const thumbnail = await new Browser().get(`/uploads/${project.thumbnailKey}`);
		expect(thumbnail.headers.get('content-type')).toBe('image/webp');
		expect((await admin.post(`${path}?/edit`, { field: 'play_url', play_url: '' })).status).toBe(400);
		expect((await admin.post(`${path}?/edit`, { field: 'thumbnail', remove: '1' })).status).toBe(400);
	});

	test('shipping needs a description and what inspired you, which shows under it once approved', async () => {
		const browser = await explorer();
		const path = (await browser.post('/projects/new', { title: FIELDS.title })).location ?? '';
		for (const field of ['play_url', 'source_url'] as const) {
			await browser.post(`${path}?/edit`, { field, [field]: FIELDS[field] });
		}
		await browser.postFiles(`${path}?/edit`, { field: 'thumbnail', thumbnail: PNG });
		expect((await browser.post(`${path}?/ship`, DECLARED)).texts('.draft [role=alert]')).toEqual([
			'Add a description before shipping.'
		]);
		await browser.post(`${path}?/edit`, { field: 'description', description: FIELDS.description });
		expect((await browser.post(`${path}?/ship`, DECLARED)).texts('.draft [role=alert]')).toEqual([
			'Add what inspired you before shipping.'
		]);
		await browser.post(`${path}?/edit`, { field: 'inspiration', inspiration: FIELDS.inspiration });
		expect((await browser.post(`${path}?/ship`, DECLARED)).status).toBe(200);
		expect((await browser.post(`${path}?/edit`, { field: 'inspiration', inspiration: '' })).status).toBe(403);
		expect((await findProject((await allProjects())[0].id)).inspirationAddedAt).not.toBeNull();

		const admin = new Browser();
		await admin.logInAsAdmin();
		await admin.post(`${path}?/review`, {
			decision: 'approved',
			hours: '1',
			tokens: '1',
			technical_features: 'A slider',
			justification: 'Hackatime'
		});
		const page = await new Browser().get(path);
		expect(page.texts('.text-heading, .description')).toEqual([
			'Description',
			FIELDS.description,
			'Inspiration',
			FIELDS.inspiration
		]);
	});

	test('a new project needs only a title, and shipping needs the links', async () => {
		const browser = await explorer();
		expect((await browser.post('/projects/new', { title: '  ' })).texts('.platform-field-error')).toEqual([
			'Give your explorable a title.'
		]);
		const path = (await browser.post('/projects/new', { title: 'Why do cats purr?' })).location ?? '';
		const empty = await browser.get(path);
		expect(empty.texts('.step-open')).toEqual(['Add thumbnail', 'Add description']);
		expect(empty.all('#invite-link')).toHaveLength(1);
		await browser.postFiles(`${path}?/edit`, { field: 'thumbnail', thumbnail: PNG });
		expect((await browser.post(`${path}?/ship`, DECLARED)).status).toBe(400);
		await browser.post(`${path}?/edit`, { field: 'description', description: FIELDS.description });
		await browser.post(`${path}?/edit`, {
			field: 'source_url',
			source_url: FIELDS.source_url,
			title: 'Must not change'
		});
		const draft = await browser.get(path);
		expect(draft.texts('h1')).toEqual(['Why do cats purr?']);
		expect(draft.texts('.description')).toEqual([FIELDS.description]);
		expect((await browser.post(`${path}?/ship`, DECLARED)).status).toBe(400);
	});

	test('links must be https and somewhere else', async () => {
		const browser = await explorer();
		const path = (await browser.post('/projects/new', { title: FIELDS.title })).location;
		for (const [play_url, message] of [
			['http://ada.github.io/toast/', 'Use a full https:// link, like https://you.github.io/project.'],
			['javascript:alert(1)', 'Use a full https:// link, like https://you.github.io/project.'],
			['https://explorables.hackclub.com/explore', 'Link to where your explorable is hosted, not this site.']
		]) {
			const page = await browser.post(`${path}?/edit`, { field: 'play_url', play_url });
			expect(page.texts('#play_url_error'), play_url).toEqual([message]);
		}
		const notImage = new Blob(['<svg onload=alert(1)>'], { type: 'image/png' });
		const page = await browser.postFiles(`${path}?/edit`, { field: 'thumbnail', thumbnail: notImage });
		expect(page.texts('#thumbnail_error')).toEqual(['Use an image file.']);
		const gif = new Blob(
			[
				Buffer.from(
					'R0lGODlhAgACAIAAAExpcf8AACH5BAUAAAAALAAAAAACAAIAAAICjFMAIfkEBQAAAAAsAAAAAAIAAgCATGlxAAD/AgKMUwA7',
					'base64'
				)
			],
			{ type: 'image/gif' }
		);
		const animated = await browser.postFiles(`${path}?/edit`, { field: 'thumbnail', thumbnail: gif });
		expect(animated.texts('#thumbnail_error')).toEqual(['Use a still image.']);
		expect((await allProjects()).map((p) => p.playUrl)).toEqual(['']);
	});

	test('takes a thumbnail of a few megabytes, as a phone screenshot can be', async () => {
		const browser = await explorer();
		const path = (await browser.post('/projects/new', { title: FIELDS.title })).location;
		const big = new Blob([await PNG.arrayBuffer(), new Uint8Array(4 * 1024 * 1024)], { type: 'image/png' });
		const page = await browser.postFiles(`${path}?/edit`, { field: 'thumbnail', thumbnail: big });
		expect(page.status).toBe(200);
		const tooBig = new Blob([await PNG.arrayBuffer(), new Uint8Array(20.5 * 1024 * 1024)], { type: 'image/png' });
		const rejected = await browser.postFiles(`${path}?/edit`, { field: 'thumbnail', thumbnail: tooBig });
		expect(rejected.texts('#thumbnail_error')).toEqual(['Use an image under 20 MB.']);
	});

	test('odd ids and page names are not found, not referral codes', async () => {
		const browser = new Browser();
		for (const path of ['/projects/abc', '/projects/1', '/projects/abcdefgi', '/users']) {
			expect((await browser.get(path)).status, path).toBe(404);
		}
		expect((await browser.get('/projects')).location).toBe('/login?next=%2Fprojects');
		expect((await browser.get('/prizes')).status).toBe(200);
		expect((await browser.postJson('/projects/abc/view', {})).status).toBe(404);
	});

	test("you can't edit someone else's project", async () => {
		const owner = await createUser('heidi');
		const project = await createProject(owner.id);
		const browser = await explorer();
		const path = `/projects/${project.publicId}`;
		expect((await browser.get(path)).all('form[action="?/edit"]')).toHaveLength(0);
		expect((await browser.post(`${path}?/edit`, { field: 'title', title: FIELDS.title })).status).toBe(403);
		expect((await findProject(project.id)).title).toBe('Why is the sky blue?');
	});

	test("once it's reviewed, only admins can change it", async () => {
		const browser = await explorer();
		const ada = await findUser('ada');
		const project = await createProject(ada.id);
		await approve(project.id, 2);
		const path = `/projects/${project.publicId}`;
		const page = await browser.get(path);
		expect(page.all('form[action="?/edit"]')).toHaveLength(0);
		expect(page.texts('.approved-note')).toHaveLength(1);
		for (const [field, value] of Object.entries(FIELDS)) {
			expect((await browser.post(`${path}?/edit`, { field, [field]: value })).status, field).toBe(403);
		}
		expect((await browser.postFiles(`${path}?/edit`, { field: 'thumbnail', thumbnail: PNG })).status).toBe(403);
		expect(await findProject(project.id)).toMatchObject({
			title: 'Why is the sky blue?',
			playUrl: 'https://ada.github.io/sky/'
		});

		const admin = new Browser();
		await admin.logInAsAdmin();
		await admin.post('/welcome', { username: 'orga', talk_about: 'knots' });
		expect((await admin.get(path)).all('form[action="?/edit"]')).toHaveLength(0);
		expect((await admin.get(`${path}?edit`)).all('form[action="?/edit"]').length).toBeGreaterThan(0);
		expect((await admin.post(`${path}?/edit`, { field: 'title', title: FIELDS.title })).status).toBe(200);
		expect((await findProject(project.id)).title).toBe(FIELDS.title);
	});

	test('likes and favorites toggle, and favorites show on your profile', async () => {
		const owner = await createUser('heidi');
		const project = await createProject(owner.id);
		const browser = await explorer();
		await browser.post(`/projects/${project.publicId}?/like`, { on: 'true' });
		await browser.post(`/projects/${project.publicId}?/favorite`, { on: 'true' });
		await browser.post(`/projects/${project.publicId}?/like`, { on: 'true' });
		let page = await browser.get(`/projects/${project.publicId}`);
		expect(page.all('.stat[aria-pressed=true]')).toHaveLength(2);
		expect(page.texts('.stat')[0]).toMatch(/^1 likes/);

		await browser.post(`/projects/${project.publicId}?/like`, { on: 'false' });
		page = await browser.get(`/projects/${project.publicId}`);
		expect(page.all('.stat[aria-pressed=true]')).toHaveLength(1);
		expect((await browser.get('/users/ada')).texts('#favorites + .platform-row-body .platform-card-title')).toEqual([
			'Why is the sky blue?'
		]);

		const loggedOut = await new Browser().post(`/projects/${project.publicId}?/like`, { on: 'true' });
		expect(loggedOut.location).toMatch(/^\/login/);
	});

	test('views count each address once, keep it encrypted, and skip the authors', async () => {
		const owner = await createUser('heidi');
		const project = await createProject(owner.id);
		const visitor = new Browser();
		const { view } = JSON.parse((await visitor.postJson(`/projects/${project.publicId}/view`, {})).text);
		await visitor.postJson(`/projects/${project.publicId}/view`, { view, seconds: 12 });
		await visitor.postJson(`/projects/${project.publicId}/view`, { view, seconds: 9000 });
		await visitor.postJson(`/projects/${project.publicId}/view`, {});
		// a fresh cookie from the same address (every test browser is 127.0.0.1) is the same viewer
		await new Browser().postJson(`/projects/${project.publicId}/view`, {});
		const rows = await viewRows();
		expect(rows).toMatchObject([
			{ project_id: project.id, seconds: 42 },
			{ project_id: project.id, seconds: 0 },
			{ project_id: project.id, seconds: 0 }
		]);
		expect(new Set(rows.map((row) => row.ip_key)).size).toBe(1);
		for (const row of rows) expect(row.ip).toMatch(/^v1:/);
		expect(rows.map((row) => row.ip).join()).not.toContain('127.0.0.1');
		expect((await visitor.get(`/projects/${project.publicId}`)).texts('.stat')[2]).toMatch(/^1 views/);

		const reader = execFileSync('node', ['scripts/decrypt-ip.js', rows[0].ip], { encoding: 'utf8' });
		expect(reader.trim()).toMatch(/^(::ffff:)?127\.0\.0\.1$/);

		const admin = new Browser();
		await admin.logInAsAdmin();
		await admin.post('/welcome', { username: 'orga', talk_about: 'knots' });
		await admin.postJson(`/projects/${project.publicId}/view`, {});
		const adminPage = await admin.get(`/projects/${project.publicId}`);
		expect(adminPage.texts('.stat')[2]).toMatch(/^1 views/);
		expect(adminPage.text).toContain('1 logged-in viewer');

		const author = new Browser();
		await author.logIn({ email: 'heidi@example.com' });
		expect(JSON.parse((await author.postJson(`/projects/${project.publicId}/view`, {})).text)).toEqual({ view: null });
	});

	test('explore searches and filters by tag', async () => {
		const owner = await createUser('heidi');
		await createProject(owner.id, { title: 'Bread goes stale', tags: ['chemistry'] });
		await createProject(owner.id, { title: 'Saturn has rings', tags: ['physics'] });
		await createProject(owner.id, { title: 'Unshipped', tags: ['physics'], approvedAt: null });
		const browser = new Browser();
		expect((await browser.get('/explore?q=bread')).texts('.platform-card-title')).toEqual(['Bread goes stale']);
		expect((await browser.get('/explore?tag=physics')).texts('.platform-card-title')).toEqual(['Saturn has rings']);
		expect((await browser.get('/explore?all')).texts('.platform-card-title')).toHaveLength(2);
		expect((await browser.get('/explore')).texts('#tags-heading + .tag-cloud a')).toHaveLength(2);
	});
});

describe('teams', () => {
	// drops the avatar's initial
	const members = (page: { texts(selector: string): string[] }) =>
		page.texts('.team-members li').map((text) => text.replace(/^\S /, ''));

	async function draftWithInvite() {
		const ada = await explorer('ada');
		const path = (await ada.post('/projects/new', { title: FIELDS.title })).location ?? '';
		const invite = (await ada.get(path)).document.querySelector<HTMLInputElement>('#invite-link')?.value ?? '';
		return { ada, path, invite: new URL(invite).pathname };
	}

	test('signing up through an invite shows the team and joins it in one step', async () => {
		const { path, invite } = await draftWithInvite();
		const cyd = new Browser();
		await cyd.logIn({ email: 'cyd@example.com' });
		const welcome = `/welcome?next=${encodeURIComponent(invite)}`;
		const page = await cyd.get(welcome);
		expect(page.all('#talk_about')).toHaveLength(0);
		expect(page.texts('h1')).toEqual([FIELDS.title]);
		expect((await cyd.post(welcome, { username: 'cyd' })).location).toBe(path);
		expect(members(await cyd.get(path))).toEqual(['ada', 'cyd (you) Leave']);
		expect(await allProjects()).toHaveLength(1);
	});

	test('an invite link adds up to three people, who can all edit and see the draft', async () => {
		const { ada, path, invite } = await draftWithInvite();
		expect(invite).toMatch(/^\/join\/[2-9a-hjkmnp-z]{12}$/);

		const ben = await explorer('ben');
		expect((await ben.get(path)).status).toBe(404);
		expect((await ben.get(invite)).texts('.join-lead')).toEqual(['Why is toast brown? by ada']);
		expect((await ben.post(invite, {})).location).toBe(path);
		expect((await ben.get(path)).texts('.draft-status')).toEqual(['Draft. Only your team can see it.']);
		expect((await ben.post(`${path}?/edit`, { field: 'title', title: 'Toast!' })).status).toBe(200);
		expect((await ada.get(path)).texts('h1')).toEqual(['Toast!']);

		const cy = await explorer('cyd');
		await cy.post(invite, {});
		const team = await ada.get(path);
		expect(members(team)).toEqual(['ada (you) Leave', 'ben Remove', 'cyd Remove']);
		expect(team.texts('.team-note')).toEqual(['Your team is full.']);

		const dee = await explorer('dee');
		expect((await dee.get(invite)).texts('.join-problem')).toEqual(['The team is full.']);
		await dee.post(invite, {});
		expect((await dee.get(path)).status).toBe(404);
	});

	test('only the creator removes people, anyone else can leave, and the last one stays', async () => {
		const { ada, path, invite } = await draftWithInvite();
		const ben = await explorer('ben');
		await ben.post(invite, {});
		const benId = (await findUser('ben')).id;
		const adaId = (await findUser('ada')).id;

		expect(members(await ben.get(path))).toEqual(['ada', 'ben (you) Leave']);
		expect((await ben.post(`${path}?/remove`, { member: adaId })).status).toBe(403);

		expect((await ada.post(`${path}?/remove`, { member: benId })).status).toBe(200);
		expect((await ben.get(path)).status).toBe(404);

		await ben.post(invite, {});
		expect((await ada.post(`${path}?/leave`, {})).location).toBe('/projects');
		expect(members(await ben.get(path))).toEqual(['ben (you)']);
		expect((await ben.post(`${path}?/leave`, {})).status).toBe(400);
	});

	test('each teammate says what they did, privately, before the team can ship', async () => {
		const { ada, path, invite } = await draftWithInvite();
		const ben = await explorer('ben');
		await ben.post(invite, {});
		await editFields(ada, path);
		await ada.postFiles(`${path}?/edit`, { field: 'thumbnail', thumbnail: PNG });
		expect((await ada.post(`${path}?/ship`, DECLARED)).texts('.draft [role=alert]')).toEqual(['Waiting on ada, ben.']);

		expect((await ada.post(`${path}?/contribution`, { contribution: '  ' })).status).toBe(400);
		await ada.post(`${path}?/contribution`, { contribution: 'All the code.' });
		const adaView = await ada.get(path);
		expect(adaView.all('#step-contribution')[0].getAttribute('value')).toBe('All the code.');
		expect(adaView.texts('.step-note')).toContain('Waiting on ben.');
		expect((await ada.post(`${path}?/ship`, DECLARED)).texts('.draft [role=alert]')).toEqual(['Waiting on ben.']);

		await ben.post(`${path}?/contribution`, { contribution: 'The drawings.' });
		const benView = await ben.get(path);
		expect(benView.all('#step-contribution')[0].getAttribute('value')).toBe('The drawings.');
		expect(benView.text).not.toContain('All the code.');
		expect((await ben.post(`${path}?/ship`, DECLARED)).status).toBe(200);
		expect((await ada.post(`${path}?/contribution`, { contribution: 'Changed it.' })).status).toBe(400);

		const admin = new Browser();
		await admin.logInAsAdmin();
		expect((await admin.get(`${path}?review`)).texts('.review-column p')).toEqual(
			expect.arrayContaining(['ada: All the code.', 'ben: The drawings.'])
		);
	});

	test('a new link retires the old one, and shipping locks the team', async () => {
		const { ada, path, invite } = await draftWithInvite();
		await ada.post(`${path}?/resetInvite`, {});
		expect((await (await explorer('ben')).get(invite)).status).toBe(404);

		const fresh = new URL((await ada.get(path)).document.querySelector<HTMLInputElement>('#invite-link')?.value ?? '')
			.pathname;
		await editFields(ada, path);
		await ada.postFiles(`${path}?/edit`, { field: 'thumbnail', thumbnail: PNG });
		expect((await ada.post(`${path}?/ship`, DECLARED)).status).toBe(200);
		expect((await ada.get(path)).all('.team')).toHaveLength(0);
		const cy = await explorer('cyd');
		expect((await cy.get(fresh)).texts('.join-problem')).toEqual(['It already shipped.']);
		await cy.post(fresh, {});
		expect((await allProjects()).length).toBe(1);
		expect((await cy.get('/projects')).texts('.platform-card-title')).toEqual([]);
	});
});

describe('home', () => {
	test('before launch the platform is hidden from everyone but admins', async () => {
		const closed = new Browser(BARE);
		for (const path of ['/explore', '/prizes', '/resources', '/tutorial', '/projects/new']) {
			expect((await closed.get(path)).status, path).toBe(404);
		}
		expect((await closed.post('/prizes/magazine', {})).status).toBe(404);
		const landing = await closed.get('/');
		expect(landing.texts('.landing-form button')).toEqual(['RSVP!']);
		expect(landing.all('a[href="/explore"]')).toHaveLength(0);
		const open = await new Browser().get('/');
		expect(open.texts('.landing-form button')).toEqual(["I'm a teen!"]);
		expect(open.all('.landing-form a[href="/educator-guide"]')).toHaveLength(1);
		expect((await new Browser().get('/tutorial')).status).toBe(200);
	});

	test('beginners find the tutorial from their draft and Information', async () => {
		const browser = await explorer();
		expect((await browser.get('/resources')).all('main a[href="/tutorial"]')).toHaveLength(1);
		const draft = (await browser.post('/projects/new', { title: FIELDS.title })).location ?? '';
		expect((await browser.get(draft)).all('.draft a[href="/tutorial"]').length).toBeGreaterThan(0);
		const tutorial = await browser.get('/tutorial');
		expect(tutorial.texts('.platform-nav a[aria-current="page"]')).toEqual(['Information']);
	});

	test('explorers land on Explore, and the landing stays at /about', async () => {
		expect((await new Browser().get('/')).status).toBe(200);
		const browser = await explorer();
		expect((await browser.get('/')).location).toBe('/explore');
		expect((await browser.get('/?ref=hourofai')).location).toBe('/explore');
		expect((await browser.get('/about')).status).toBe(200);
		expect((await browser.get('/stickers')).status).toBe(200);
	});

	test('your draft shows on Explore', async () => {
		const browser = await explorer();
		await browser.post('/projects/new', { title: 'Why do cats purr?' });
		expect((await browser.get('/explore')).texts('.explore-draft-card strong')).toEqual(['Why do cats purr?']);
	});

	test('my projects lists drafts too', async () => {
		const browser = await explorer();
		await browser.post('/projects/new', { title: FIELDS.title });
		const page = await browser.get('/projects');
		expect(page.texts('.platform-nav a')).toEqual(['Explore', 'My projects', 'Prizes', 'Information']);
		expect(page.texts('.platform-nav [aria-current=page]')).toEqual(['My projects']);
		expect((await browser.get('/users/ada')).all('#projects a[href="/projects"]')).toHaveLength(1);
		expect(page.texts('.platform-card-title')).toEqual(['Why is toast brown?']);
		expect(page.texts('.platform-card-draft')).toEqual(['Draft']);
	});
});

describe('embedding', () => {
	test('a project that refuses framing links out instead', async () => {
		const ada = await createUser('ada');
		const embedded = await createProject(ada.id);
		const linked = await createProject(ada.id, { embed: false });
		expect((await new Browser().get(`/projects/${embedded.publicId}`)).all('.theater iframe')).toHaveLength(1);
		const page = await new Browser().get(`/projects/${linked.publicId}`);
		expect(page.all('.theater iframe')).toHaveLength(0);
		expect(page.texts('.link-out a')).toEqual(['Play on ada.github.io']);
	});

	test('only admins can check embedding again', async () => {
		const project = await createProject((await createUser('ada')).id);
		expect((await (await explorer('bob')).post(`/projects/${project.publicId}?/recheck`, {})).status).toBe(403);
	});
});

describe('security headers', () => {
	test('pages carry a CSP with a nonce and the runtime hosts, and refuse framing', async () => {
		const page = await new Browser().get('/explore');
		const policy = page.headers.get('content-security-policy') ?? '';
		expect(policy).toMatch(/script-src 'self' [^;]*'nonce-[^']+'/);
		expect(policy).toContain("object-src 'none'");
		expect(policy).toContain("frame-ancestors 'none'");
		// the mock Hack Club Auth, which logging in posts a form to
		expect(policy).toMatch(/form-action 'self' http:\/\/localhost:\d+/);
		expect(page.headers.get('x-frame-options')).toBe('DENY');
		expect(page.headers.get('x-content-type-options')).toBe('nosniff');
		expect(page.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
	});

	test('big bodies are refused except for thumbnail uploads', async () => {
		const page = await new Browser().request('/auth/hackclub', { method: 'POST', body: 'x'.repeat(1024 * 1024 + 1) });
		expect(page.status).toBe(413);
	});

	test("tutorial previews are sandboxed pages of their own, and only the tutorial's", async () => {
		const page = await new Browser().get('/tutorial/preview/finished');
		expect(page.status).toBe(200);
		expect(page.headers.get('content-security-policy')).toContain('sandbox allow-scripts');
		expect(page.headers.get('x-frame-options')).toBe('SAMEORIGIN');
		expect((await new Browser().get('/tutorial/preview/toString')).status).toBe(404);
		const tutorial = await new Browser().get('/tutorial');
		expect(tutorial.all('iframe[srcdoc]')).toHaveLength(0);
		expect(tutorial.all('iframe[src^="/tutorial/preview/"]').length).toBeGreaterThan(0);
	});
});

describe('prizes', () => {
	test('claims spend reviewed tokens one prize at a time, never more than you have', async () => {
		const browser = await explorer();
		const ada = await findUser('ada');
		await approve((await createProject(ada.id)).id, 2);
		await addShip((await createProject(ada.id)).id, { tokens: 5 });

		expect((await browser.get('/prizes/nope')).status).toBe(404);
		expect((await browser.post('/prizes/magazine', { city: 'Shelburne' })).status).toBe(422);
		expect(await claimRows()).toEqual([]);

		expect((await browser.post('/prizes/magazine', ADDRESS)).location).toBe('/prizes?claimed=magazine');
		await browser.post('/prizes/pinecil', ADDRESS);
		expect(await claimRows()).toEqual([
			{ prize: 'magazine', quantity: 1, tokens: 1 },
			{ prize: 'pinecil', quantity: 1, tokens: 1 }
		]);
		expect((await browser.post('/prizes/magazine', ADDRESS)).status).toBe(409);
		expect((await browser.get('/prizes/magazine')).all('input[name=address_line1][value="15 Falls Rd"]')).toHaveLength(
			1
		);
		expect((await new Browser().post('/prizes/magazine', ADDRESS)).location).toBe('/login?next=%2Fprizes%2Fmagazine');
	});

	test('the shirt needs a size, is free once for ships from before the deadline, then costs a token', async () => {
		const browser = await explorer();
		const ada = await findUser('ada');
		await addShip((await createProject(ada.id)).id, {
			decision: 'approved',
			tokens: 1,
			createdAt: new Date('2026-12-28T20:00:00Z')
		});

		const list = await browser.get('/prizes');
		expect(list.texts('.prize-grid > li h3')[0]).toBe('Explorables t-shirt');
		expect(list.texts('.is-pinned .prize-select')[0]).toContain('free');

		expect((await browser.post('/prizes/tshirt', ADDRESS)).status).toBe(422);
		expect((await browser.post('/prizes/tshirt', { ...ADDRESS, size: '3XL' })).status).toBe(422);
		expect((await browser.post('/prizes/tshirt', { ...ADDRESS, size: 'M' })).location).toBe('/prizes?claimed=tshirt');
		expect(await sizeRows()).toEqual([{ tokens: 0, size: 'M' }]);

		// the free one is used up, so the next costs the token they still have
		await browser.post('/prizes/tshirt', { ...ADDRESS, size: 'L' });
		expect(await sizeRows()).toEqual([
			{ tokens: 0, size: 'M' },
			{ tokens: 1, size: 'L' }
		]);
		expect((await browser.post('/prizes/tshirt', { ...ADDRESS, size: 'L' })).status).toBe(409);
	});

	test("nobody gets a shirt they can't have: one free one even claimed at once, none without a token, prices are the server's", async () => {
		const browser = await explorer();
		expect((await browser.post('/prizes/tshirt', { ...ADDRESS, size: 'M' })).status).toBe(409);
		expect((await browser.post('/prizes/tshirt', { ...ADDRESS, size: 'M', tokens: '0' })).status).toBe(409);
		expect(await sizeRows()).toEqual([]);

		const ada = await findUser('ada');
		await addShip((await createProject(ada.id)).id, { decision: 'approved', tokens: 0 });
		const tries = await Promise.all(
			Array.from({ length: 5 }, () => browser.post('/prizes/tshirt', { ...ADDRESS, size: 'S' }))
		);
		expect(tries.filter((page) => page.location === '/prizes?claimed=tshirt')).toHaveLength(1);
		expect(await sizeRows()).toEqual([{ tokens: 0, size: 'S' }]);
	});

	test('other prizes and the free shirt leave each other alone', async () => {
		const browser = await explorer();
		const ada = await findUser('ada');
		await approve((await createProject(ada.id)).id, 2);

		// all their tokens spent first, and the shirt is still free
		await browser.post('/prizes/magazine', ADDRESS);
		await browser.post('/prizes/pinecil', ADDRESS);
		expect((await browser.post('/prizes/tshirt', { ...ADDRESS, size: 'XL' })).location).toBe('/prizes?claimed=tshirt');
		// and the shirt didn't use any, so there are none for more
		expect((await browser.post('/prizes/esp32', ADDRESS)).status).toBe(409);
		expect(await claimRows()).toEqual([
			{ prize: 'magazine', quantity: 1, tokens: 1 },
			{ prize: 'pinecil', quantity: 1, tokens: 1 },
			{ prize: 'tshirt', quantity: 1, tokens: 0 }
		]);
		const list = await browser.get('/prizes');
		expect(list.texts('.claimed')[0]).toContain('Explorables t-shirt x1');
	});

	test('ships from after the deadline pay a token for the shirt', async () => {
		const browser = await explorer();
		const ada = await findUser('ada');
		await addShip((await createProject(ada.id)).id, {
			decision: 'approved',
			tokens: 1,
			createdAt: new Date('2026-12-29T13:00:00Z')
		});
		expect((await browser.get('/prizes/tshirt')).texts('.claim-cost')[0]).toContain('Costs 1 token');
		await browser.post('/prizes/tshirt', { ...ADDRESS, size: 'S' });
		expect(await claimRows()).toEqual([{ prize: 'tshirt', quantity: 1, tokens: 1 }]);
	});

	test("checkout fills in Hack Club Auth's address and saves the one you ship to", async () => {
		const browser = new Browser();
		await browser.logIn({
			address: {
				street_address: '15 Falls Road\nUnit 2',
				locality: 'Shelburne',
				region: 'VT',
				postal_code: '05482',
				country: 'US'
			}
		});
		await browser.post('/welcome', { username: 'ada', talk_about: 'knots' });
		const checkout = await browser.get('/prizes/magazine');
		const value = (name: string) => checkout.all(`input[name=${name}]`)[0]?.getAttribute('value');
		expect([value('address_line1'), value('address_line2'), value('city'), value('country')]).toEqual([
			'15 Falls Road',
			'Unit 2',
			'Shelburne',
			'US'
		]);

		await approve((await createProject((await findUser('ada')).id)).id, 1);
		await browser.post('/prizes/magazine', { ...ADDRESS, address_line1: '1 New Rd' });
		expect((await findUser('ada')).addressLine1).toBe('1 New Rd');
		const settings = await browser.get('/settings');
		expect(settings.all('input[name=address_line1][value="1 New Rd"]')).toHaveLength(1);
	});
});
