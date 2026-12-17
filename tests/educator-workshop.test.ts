import { describe, expect, test } from 'vitest';
import { Browser } from './helpers/browser.ts';
import { allSignups, allWorkshopSignups } from './helpers/db.ts';

const teacher = (overrides?: Record<string, string>) => ({
	first_name: 'Grace',
	last_name: 'Hopper',
	email: ' Grace@Example.edu ',
	school: 'Orpheus High School, Burlington',
	role: 'CS teacher',
	...overrides
});

describe('the educator workshop signup', () => {
	test('saves a teacher with the ref and utm of the link they came from', async () => {
		const browser = new Browser();
		const page = await browser.get('/educator-workshop?ref=codeai&utm_campaign=launch');
		expect(page.status).toBe(200);
		expect(page.all('form[method=post] input[type=hidden][name=ref][value=codeai]')).toHaveLength(1);

		const done = await browser.post('/educator-workshop', teacher({ ref: 'codeai', utm_campaign: 'launch' }));
		expect(done.status).toBe(200);
		expect(done.texts('[role=status]')[0]).toMatch(/signed up/);

		const [row, ...others] = await allWorkshopSignups();
		expect(others).toEqual([]);
		expect([row.firstName, row.lastName, row.email, row.school, row.role, row.ref, row.utmCampaign]).toEqual([
			'Grace',
			'Hopper',
			'grace@example.edu',
			'Orpheus High School, Burlington',
			'CS teacher',
			'codeai',
			'launch'
		]);
		expect(await allSignups()).toEqual([]);
	});

	test("signing up again with the same email can't change the first signup", async () => {
		const browser = new Browser();
		await browser.post('/educator-workshop', teacher({ ref: 'codeai' }));
		await browser.post('/educator-workshop', teacher({ school: 'Somewhere Else', ref: 'other' }));
		const [row, ...others] = await allWorkshopSignups();
		expect(others).toEqual([]);
		expect([row.school, row.ref]).toEqual(['Orpheus High School, Burlington', 'codeai']);
	});

	test('a repeat signup fills in a ref the first one lacked', async () => {
		const browser = new Browser();
		await browser.post('/educator-workshop', teacher());
		await browser.post('/educator-workshop', teacher({ ref: 'codeai', utm_source: 'guide' }));
		const [row] = await allWorkshopSignups();
		expect([row.ref, row.utmSource]).toEqual(['codeai', 'guide']);
	});

	test("a repeat signup never mixes its utm into the first one's ref", async () => {
		const browser = new Browser();
		await browser.post('/educator-workshop', teacher({ ref: 'codeai' }));
		await browser.post('/educator-workshop', teacher({ utm_source: 'chatgpt.com' }));
		const [row] = await allWorkshopSignups();
		expect([row.ref, row.utmSource]).toEqual(['codeai', null]);
	});

	test('a missing or bad field is shown next to it and nothing is saved', async () => {
		const page = await new Browser().post('/educator-workshop', teacher({ email: 'grace', role: ' ' }));
		expect(page.status).toBe(422);
		expect(page.texts('#workshop-email-error')).toEqual(['Not an email address.']);
		expect(page.texts('#workshop-role-error')).toEqual(['Enter your role.']);
		expect(page.all('#workshop-school[value="Orpheus High School, Burlington"]')).toHaveLength(1);
		expect(await allWorkshopSignups()).toEqual([]);
	});
});
