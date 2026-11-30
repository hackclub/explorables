import { describe, expect, test } from 'vitest';
import { type Field, readSignupForm, type SignupForm, validateSignup, wantsStickers } from './signup-form.ts';

const PROJECT = 'https://studio.code.org/projects/weblab2/11111111-2222-4333-8444-555555555555';

const form = (fields: Record<string, string>) => {
	const data = new FormData();
	for (const [key, value] of Object.entries(fields)) data.set(key, value);
	return readSignupForm(data);
};
const check = (fields: Record<string, string>, mode: SignupForm = 'signup') =>
	validateSignup(form(fields), { form: mode });
const valid = { first_name: 'Ada', email: 'a@b.co', project_link: PROJECT, age_confirmed: '1' };

describe('validateSignup', () => {
	test('a minimal signup is valid and normalized', () => {
		const { values, errors } = check({
			first_name: '  Ada  ',
			email: ' Ada@Example.COM ',
			project_link: `${PROJECT}/edit`,
			age_confirmed: '1'
		});
		expect(errors).toEqual({});
		expect(values.first_name).toBe('Ada');
		expect(values.email).toBe('ada@example.com');
		expect(values.project_url).toBe(PROJECT);
		expect(values.project_lab).toBe('weblab2');
		expect(wantsStickers(values)).toBe(false);
	});

	test('requires every core field, one message each', () => {
		expect(check({ first_name: ' ', email: '', project_link: '', age_confirmed: '0' }).errors).toEqual({
			first_name: 'Enter your first name.',
			email: 'Enter your email.',
			age_confirmed: 'You must be 13-18.',
			project_link: 'Paste your project link.'
		});
	});

	test('rejects bad emails and links, pointing to the Share button', () => {
		const { errors } = check({ ...valid, email: 'nope', project_link: 'https://scratch.mit.edu/projects/1' });
		expect(errors.email).toBe('Not an email address.');
		expect(errors.project_link).toBe('Not an AI Makerspace link. Use the Share button.');
	});

	test('keeps what was typed for re-showing the form', () => {
		expect(check({ project_link: ' not a link ' }).values.project_link).toBe('not a link');
	});

	test('an empty address means no stickers; any part of one needs the rest', () => {
		expect(check({ ...valid, city: ' ' }).errors).toEqual({});

		const { errors } = check({ ...valid, city: 'Vermont' });
		expect(Object.keys(errors)).toEqual(['address_line1', 'state', 'postal_code', 'country']);
		expect(new Set(Object.values(errors))).toEqual(new Set(['Needed for stickers.']));
	});

	test('accepts a full address with line 2 empty', () => {
		const { values, errors } = check({
			...valid,
			address_line1: '15 Falls Rd',
			address_line2: '',
			city: 'Shelburne',
			state: 'VT',
			postal_code: '05482',
			country: 'USA'
		});
		expect(errors).toEqual({});
		expect(values.address_line2).toBeNull();
		expect(wantsStickers(values)).toBe(true);
	});

	test('rejects overly long values', () => {
		const { errors } = check({ ...valid, first_name: 'a'.repeat(101), email: `${'a'.repeat(250)}@b.co` });
		expect(errors.first_name).toBe('Too long (max 100 characters).');
		expect(errors.email).toBe('Too long (max 254 characters).');
	});

	test("edits from /status don't need the email or age box, but still check the rest", () => {
		const { errors } = check({ first_name: '', project_link: 'nope', city: 'Shelburne' }, 'status');
		expect(Object.keys(errors) as Field[]).toEqual([
			'first_name',
			'project_link',
			'address_line1',
			'state',
			'postal_code',
			'country'
		]);
	});

	test("the landing page's email boxes need only the email", () => {
		const { values, errors } = check({ email: ' Ada@Example.com ' }, 'rsvp');
		expect(errors).toEqual({});
		expect([values.first_name, values.email, values.project_url]).toEqual([null, 'ada@example.com', null]);
		expect(check({}, 'rsvp').errors).toEqual({ email: 'Enter your email.' });
		expect(check({ email: 'ada' }, 'rsvp').errors).toEqual({ email: 'Not an email address.' });
	});

	test('the stickers form needs only the email and the project link', () => {
		const { values, errors } = check({ email: ' Ada@Example.com ', project_link: `${PROJECT}/edit` }, 'stickers');
		expect(errors).toEqual({});
		expect([values.first_name, values.email, values.project_url, values.age_confirmed]).toEqual([
			null,
			'ada@example.com',
			PROJECT,
			false
		]);
	});

	test('the stickers form asks for an Hour of AI project link', () => {
		expect(check({ email: '', project_link: '' }, 'stickers').errors).toEqual({
			email: 'Enter your email.',
			project_link: 'Paste your Hour of AI project link.'
		});
		expect(check({ email: 'a@b.co', project_link: 'https://scratch.mit.edu/projects/1' }, 'stickers').errors).toEqual({
			project_link: 'Not a studio.code.org project link.'
		});
	});
});
