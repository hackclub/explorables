import { describe, expect, test } from 'vitest';
import { Browser } from './helpers/browser.ts';
import { allSignups, createSignup, PROJECT } from './helpers/db.ts';

const signupForm = (overrides: Record<string, string> = {}) => ({
	first_name: 'Ada',
	email: 'ada@example.com',
	project_link: `${PROJECT}/edit`,
	age_confirmed: '1',
	...overrides
});

describe('signing up', () => {
	test("the landing page's email boxes all sign up with just the email, the same way", async () => {
		const browser = new Browser();
		const page = await browser.get('/?ref=hourofai');
		const forms = page.all("form[action='?/rsvp'][method=post]");
		expect(forms.length).toBe(3); // the RSVP, the hackathon trip's "Count me in!" and "What will you explore?"'s
		for (const form of forms) {
			expect(form.querySelectorAll('input[type=email][name=email]')).toHaveLength(1);
			expect(form.querySelectorAll('input[type=hidden][name=ref][value=hourofai]')).toHaveLength(1);
		}

		expect((await browser.post('/?/rsvp', { email: ' Ada@Example.com ', ref: 'hourofai' })).status).toBe(200);
		const [signup, ...others] = await allSignups();
		expect(others).toEqual([]);
		expect([signup.email, signup.ref, signup.firstName, signup.projectUrl]).toEqual([
			'ada@example.com',
			'hourofai',
			'',
			''
		]);

		// Again with the same email: still done, still one signup.
		expect((await browser.post('/?/rsvp', { email: 'ada@example.com' })).status).toBe(200);
		expect(await allSignups()).toHaveLength(1);

		// Not an email: refused, nothing saved.
		expect((await browser.post('/?/rsvp', { email: 'ada' })).status).toBe(422);
		expect(await allSignups()).toHaveLength(1);

		// Then the stickers form with the same email fills that signup in (rather than calling it a repeat).
		const stickers = await browser.post('/stickers?/stickers', {
			email: 'ada@example.com',
			project_link: `${PROJECT}/edit`
		});
		expect(stickers.status).toBe(303);
		const [filled, ...rest] = await allSignups();
		expect(rest).toEqual([]);
		expect([filled.id, filled.projectUrl, filled.ref]).toEqual([signup.id, PROJECT, 'hourofai']);
	});

	test('signs up and redirects to the thanks page, saving the request details', async () => {
		const browser = new Browser();
		expect((await browser.get('/signup')).status).toBe(200);
		const page = await browser.post('/signup', signupForm(), { 'user-agent': 'Chromebook' });
		expect(page.status).toBe(303);
		expect(page.location).toBe('/thanks');

		const [signup, ...others] = await allSignups();
		expect(others).toEqual([]);
		expect([signup.firstName, signup.email, signup.projectUrl, signup.ageConfirmed, signup.userAgent]).toEqual([
			'Ada',
			'ada@example.com',
			PROJECT,
			true,
			'Chromebook'
		]);
		expect(signup.ip).toBeTruthy();
	});

	test('with an address, the thanks page mentions stickers', async () => {
		const browser = new Browser();
		const page = await browser.post(
			'/signup',
			signupForm({ address_line1: '15 Falls Rd', city: 'Shelburne', state: 'VT', postal_code: '05482', country: 'USA' })
		);
		expect(page.location).toBe('/thanks?stickers=1');
		expect((await browser.follow(page)).texts('p').join('\n')).toMatch(/send your stickers to the address you gave us/);
	});

	test('errors re-render the form with what was typed, marking each field', async () => {
		const page = await new Browser().post(
			'/signup',
			signupForm({ first_name: '', project_link: 'https://scratch.mit.edu/x', city: 'Shelburne' })
		);
		expect(page.status).toBe(422);
		expect(page.all('[role=alert] li')).toHaveLength(2); // the link, and one "Needed for stickers." for the address
		const link = page.document.querySelector('#signup_project_link[aria-invalid=true]');
		expect(link?.getAttribute('value')).toBe('https://scratch.mit.edu/x');
		expect(page.texts('#signup_project_link_error')).toEqual(['Not an AI Makerspace link. Use the Share button.']);
		expect(page.all('details[open]')).toHaveLength(1);
		expect(await allSignups()).toEqual([]);
	});

	test('a repeat email is rejected, not updated', async () => {
		await createSignup({ firstName: 'Original' });
		const page = await new Browser().post('/signup', signupForm({ email: 'ADA@example.com', first_name: 'Impostor' }));
		expect(page.status).toBe(409);
		expect(page.texts('[role=alert]').join()).toMatch(/Already signed up/);
		expect((await allSignups()).map((s) => s.firstName)).toEqual(['Original']);
	});

	test('ref and utm from the link ride along in the form, else come from the cookie', async () => {
		const browser = new Browser();
		const page = await browser.get('/signup?ref=hourofai&utm_source=codeai&utm_bogus=x');
		expect(page.all('input[type=hidden][name=ref][value=hourofai]')).toHaveLength(1);
		expect(page.all('input[name=utm_bogus]')).toHaveLength(0);

		// Later, without them in the URL: the cookie (most recent campaign link) fills in.
		await browser.post('/signup', signupForm());
		const [first] = await allSignups();
		expect([first.ref, first.utmSource]).toEqual(['hourofai', 'codeai']);

		// The form's values win as a set, never mixed with the cookie's.
		await browser.post('/signup', { ...signupForm({ email: 'b@example.com' }), utm_campaign: 'fall' });
		const second = (await allSignups()).find((s) => s.email === 'b@example.com')!;
		expect([second.ref, second.utmSource, second.utmCampaign]).toEqual([null, null, 'fall']);
	});

	test("logged in, the signup uses the login email and the account's name", async () => {
		const browser = new Browser();
		await browser.logIn({ email: 'ada@hackclub.com', givenName: 'Ada' });
		const page = await browser.get('/signup?email=someone-else@example.com');
		const email = page.document.querySelector('#signup_email[readonly]');
		expect(email?.getAttribute('value')).toBe('ada@hackclub.com');
		expect(page.document.querySelector('#signup_first_name')).toBeNull();

		await browser.post('/signup', signupForm({ email: 'someone-else@example.com', first_name: '' }));
		expect((await allSignups()).map((s) => [s.email, s.firstName])).toEqual([['ada@hackclub.com', 'Ada']]);
	});

	test('rejects a form posted from another site', async () => {
		const page = await new Browser().post('/signup', signupForm(), { origin: 'https://evil.example' });
		expect(page.status).toBe(403);
		expect(await allSignups()).toEqual([]);
	});
});
