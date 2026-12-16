import { describe, expect, test } from 'vitest';
import { Browser } from './helpers/browser.ts';
import { createSignup, findSignup, findUser } from './helpers/db.ts';

describe('/stats/hourofai', () => {
	test('anyone sees counted signups, and CodeAI ones per Eastern day', async () => {
		await createSignup({ email: 'a@example.com', ref: 'hourofai', createdAt: new Date('2026-11-30T15:00:00Z') });
		await createSignup({
			email: 'b@example.com',
			ref: 'HourOfAI',
			projectUrl: '',
			createdAt: new Date('2026-12-01T03:00:00Z')
		});
		await createSignup({ email: 'c@example.com', ref: 'hourofai', createdAt: new Date('2026-12-01T15:00:00Z') });
		await createSignup({ email: 'd@example.com', ref: 'hourofai', isTest: true });
		await createSignup({ email: 'e@example.com', ref: 'other' });
		await createSignup({ email: 'f@example.com' });

		const page = await new Browser().get('/stats/hourofai');
		expect(page.status).toBe(200);
		expect(page.texts('.numbers dd')).toEqual(['3/5,000', '2', '5']);
		expect(page.texts('tbody td').slice(0, 4)).toEqual(['Nov 30', '2', 'Dec 1', '1']);
	});

	test('accounts count too, once with their RSVP, through the ref of whichever came first', async () => {
		const rsvp = await createSignup({
			email: 'g@example.com',
			ref: 'hourofai',
			projectUrl: '',
			createdAt: new Date('2026-12-01T15:00:00Z')
		});
		await createSignup({ email: 'j@example.com', createdAt: new Date('2026-12-01T15:00:00Z') });
		const late = new Browser();
		await late.get('/?ref=hourofai');
		await late.logIn({ email: 'j@example.com' });
		await late.post('/welcome', { username: 'j_late', talk_about: 'knots' });
		const referred = new Browser();
		await referred.get('/?ref=HourOfAI');
		await referred.logIn({ email: 'h@example.com' });
		await referred.post('/welcome', { username: 'h_ref', talk_about: 'knots' });
		for (const email of ['g@example.com', 'i@example.com']) {
			const browser = new Browser();
			await browser.logIn({ email });
			await browser.post('/welcome', { username: `${email[0]}_user`, talk_about: 'knots' });
		}

		expect((await findUser('h_ref')).ref).toBe('HourOfAI');
		expect((await findSignup(rsvp.id)).hcaSub).toBe('hca-g@example.com');
		const page = await new Browser().get('/stats/hourofai');
		expect(page.texts('.numbers dd')).toEqual(['2/5,000', '0', '4']);
		expect(page.texts('tbody td').slice(0, 2)).toEqual(['Dec 1', '1']);
	});

	test("code.org's homepage link and other CodeAI sources count for CodeAI", async () => {
		const banner = new Browser();
		await banner.get('/?ref=codeai&utm_source=codeai&utm_medium=home_page');
		await banner.logIn({ email: 'k@example.com' });
		await banner.post('/welcome', { username: 'k_codeai', talk_about: 'knots' });
		const linked = new Browser();
		await linked.get('/', { referer: 'https://hourofai.org/explorables-challenge' });
		await linked.logIn({ email: 'l@example.com' });
		await linked.post('/welcome', { username: 'l_linked', talk_about: 'knots' });
		const page = await new Browser().get('/stats/hourofai');
		expect(page.texts('.numbers dd')[0]).toBe('2/5,000');
	});

	test('with no CodeAI signups there is no chart', async () => {
		const page = await new Browser().get('/stats/hourofai');
		expect(page.texts('.numbers dd')).toEqual(['0/5,000', '0', '0']);
		expect(page.all('.chart')).toHaveLength(0);
	});
});
