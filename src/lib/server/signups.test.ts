import { describe, expect, test } from 'vitest';
import { readSignupForm, validateSignup } from '#lib/signup-form.ts';
import { findSignup, createSignup as insertSignup, PROJECT, statsSignups } from '../../../tests/helpers/db.ts';
import { createSignup, DuplicateEmail, setExcludedFromStats, signupForLogin } from './signups.ts';

const extra = { attribution: {}, ip: null, userAgent: null };
const formOf = (fields: Record<string, string>) => {
	const form = new FormData();
	for (const [key, value] of Object.entries(fields)) form.set(key, value);
	return form;
};
const values = (email: string) =>
	validateSignup(readSignupForm(formOf({ first_name: 'Ada', email, project_link: PROJECT, age_confirmed: '1' })), {
		form: 'signup'
	}).values;

describe('signups', () => {
	test('one signup per email, whatever its case', async () => {
		await createSignup(values('ada@example.com'), extra);
		await expect(createSignup({ ...values('x'), email: 'ADA@example.com' }, extra)).rejects.toBeInstanceOf(
			DuplicateEmail
		);
	});

	test('a signup with just an email (from the landing page) is filled in by a later one, but only that once', async () => {
		const rsvp = validateSignup(readSignupForm(formOf({ email: 'ada@example.com' })), { form: 'rsvp' }).values;
		const first = await createSignup(rsvp, { ...extra, attribution: { ref: 'hourofai' } });
		await expect(createSignup(rsvp, extra)).rejects.toBeInstanceOf(DuplicateEmail);

		const filled = await createSignup(values('ADA@example.com'), { ...extra, attribution: { ref: 'other' } });
		expect(filled.id).toBe(first.id);
		expect([filled.firstName, filled.projectUrl, filled.ageConfirmed, filled.ref]).toEqual([
			'Ada',
			PROJECT,
			true,
			'hourofai'
		]);

		await expect(createSignup(values('ada@example.com'), extra)).rejects.toBeInstanceOf(DuplicateEmail);
	});

	test('a login links the signup with its verified email, once', async () => {
		const signup = await insertSignup();
		expect((await signupForLogin({ sub: 'hca-1', email: 'ADA@example.com' }))?.id).toBe(signup.id);
		const linked = await findSignup(signup.id);
		expect(linked.hcaSub).toBe('hca-1');
		expect(linked.emailVerifiedAt).toBeInstanceOf(Date);

		expect((await signupForLogin({ sub: 'hca-1', email: 'new@example.com' }))?.id).toBe(signup.id);
		expect(await signupForLogin({ sub: 'hca-2', email: 'ada@example.com' })).toBeNull();
	});

	test('stats leave out excluded signups and lowercase the ref', async () => {
		const rsvp = validateSignup(readSignupForm(formOf({ email: 'grace@example.com' })), { form: 'rsvp' }).values;
		await createSignup(rsvp, { ...extra, attribution: { ref: 'HourOfAI' } });
		await createSignup(values('ada@example.com'), extra);
		const lin = await createSignup(values('lin@example.com'), extra);
		await setExcludedFromStats(lin.id, true);

		expect(await statsSignups()).toEqual([
			{ ref: 'hourofai', has_project: false },
			{ ref: null, has_project: true }
		]);
	});
});
