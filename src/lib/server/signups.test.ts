import { describe, expect, test } from 'vitest';
import { readSignupForm, validateSignup } from '#lib/signup-form.ts';
import { findSignup, createSignup as insertSignup, PROJECT } from '../../../tests/helpers/db.ts';
import { createSignup, DuplicateEmail, signupForLogin } from './signups.ts';

const extra = { attribution: {}, ip: null, userAgent: null };
const values = (email: string) => {
	const form = new FormData();
	for (const [key, value] of Object.entries({ first_name: 'Ada', email, project_link: PROJECT, age_confirmed: '1' })) {
		form.set(key, value);
	}
	return validateSignup(readSignupForm(form), { create: true }).values;
};

describe('signups', () => {
	test('one signup per email, whatever its case', async () => {
		await createSignup(values('ada@example.com'), extra);
		await expect(createSignup({ ...values('x'), email: 'ADA@example.com' }, extra)).rejects.toBeInstanceOf(
			DuplicateEmail
		);
	});

	test('a login links the signup with its verified email, once', async () => {
		const signup = await insertSignup();
		expect((await signupForLogin({ sub: 'hca-1', email: 'ADA@example.com' }))?.id).toBe(signup.id);
		const linked = await findSignup(signup.id);
		expect(linked.hcaSub).toBe('hca-1');
		expect(linked.emailVerifiedAt).toBeInstanceOf(Date);

		// Linked by sub from then on, even if that account's email changes; another account can't take it over.
		expect((await signupForLogin({ sub: 'hca-1', email: 'new@example.com' }))?.id).toBe(signup.id);
		expect(await signupForLogin({ sub: 'hca-2', email: 'ada@example.com' })).toBeNull();
	});
});
