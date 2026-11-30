import { describe, expect, test } from 'vitest';
import { Browser } from './helpers/browser.ts';
import { allSignups, createSignup, PROJECT } from './helpers/db.ts';

const stickersForm = (overrides: Record<string, string> = {}) => ({
	email: 'ada@example.com',
	project_link: `${PROJECT}/edit`,
	...overrides
});

describe('getting stickers', () => {
	test('the landing page links to /stickers, carrying ref and utm', async () => {
		const page = await new Browser().get('/?ref=hourofai&utm_source=codeai');
		expect(page.all("a[href='/stickers?ref=hourofai&utm_source=codeai']")).toHaveLength(1);
		expect(page.texts('h2')).toContain('Finished Hour of AI?');
	});

	test('/stickers is the landing page with the stickers form open; it signs up and redirects to the thanks page', async () => {
		const browser = new Browser();
		const form = await browser.get('/stickers');
		expect(form.status).toBe(200);
		const fields = "form[action='?/stickers'][method=post] :is(input[name=email], input[name=project_link])";
		expect(form.all(fields).length).toBe(2);
		expect(form.texts('a.landing-stickers-button')).toEqual(['Close']);

		const page = await browser.post('/stickers?/stickers', stickersForm({ email: ' Ada@Example.com ' }), {
			'user-agent': 'Chromebook'
		});
		expect(page.status).toBe(303);
		expect(page.location).toBe('/thanks');

		const [signup, ...others] = await allSignups();
		expect(others).toEqual([]);
		expect([signup.firstName, signup.email, signup.projectUrl, signup.ageConfirmed, signup.userAgent]).toEqual([
			'',
			'ada@example.com',
			PROJECT,
			false,
			'Chromebook'
		]);
		expect(signup.ip).toBeTruthy();
	});

	test("a link that isn't a studio.code.org project re-renders the form with what was typed", async () => {
		const page = await new Browser().post(
			'/stickers?/stickers',
			stickersForm({ project_link: 'https://scratch.mit.edu/x' })
		);
		expect(page.status).toBe(422);
		const link = page.document.querySelector('#signup_project_link[aria-invalid=true]');
		expect(link?.getAttribute('value')).toBe('https://scratch.mit.edu/x');
		expect(page.texts('#signup_project_link_error')).toEqual(['Not a studio.code.org project link.']);
		expect(page.document.querySelector('#signup_email')?.getAttribute('value')).toBe('ada@example.com');
		expect(await allSignups()).toEqual([]);
	});

	test('a repeat email is rejected, not updated', async () => {
		await createSignup({ firstName: 'Original' });
		const page = await new Browser().post('/stickers?/stickers', stickersForm({ email: 'ADA@example.com' }));
		expect(page.status).toBe(409);
		expect(page.texts('[role=alert]').join()).toMatch(/Already signed up/);
		expect((await allSignups()).map((s) => s.firstName)).toEqual(['Original']);
	});

	test('ref and utm from the link ride along in the form, else come from the cookie', async () => {
		const browser = new Browser();
		const page = await browser.get('/stickers?ref=hourofai&utm_source=codeai&utm_bogus=x');
		expect(page.all("form[action='?/stickers'] input[type=hidden][name=ref][value=hourofai]").length).toBe(1);
		expect(page.all('input[name=utm_bogus]')).toHaveLength(0);

		await browser.post('/stickers?/stickers', stickersForm());
		const [signup] = await allSignups();
		expect([signup.ref, signup.utmSource]).toEqual(['hourofai', 'codeai']);
	});

	test('logged in, it uses the login email', async () => {
		const browser = new Browser();
		await browser.logIn({ email: 'ada@hackclub.com', givenName: 'Ada' });
		const page = await browser.get('/stickers');
		expect(page.document.querySelector('#signup_email[readonly]')?.getAttribute('value')).toBe('ada@hackclub.com');

		await browser.post('/stickers?/stickers', stickersForm({ email: 'someone-else@example.com' }));
		expect((await allSignups()).map((s) => s.email)).toEqual(['ada@hackclub.com']);
	});

	test('rejects a form posted from another site', async () => {
		const page = await new Browser().post('/stickers?/stickers', stickersForm(), { origin: 'https://evil.example' });
		expect(page.status).toBe(403);
		expect(await allSignups()).toEqual([]);
	});
});
