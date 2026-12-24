import { eq, sql } from 'drizzle-orm';
import { describe, expect, test } from 'vitest';
import { EMPTY_SHIPPING, readSignupForm, validateSignup } from '#lib/signup-form.ts';
import { findSignup, createSignup as insertSignup, PROJECT, statsSignups } from '../../../tests/helpers/db.ts';
import { recordLogin } from './accounts.ts';
import { setTest } from './admin.ts';
import { db } from './db/index.ts';
import { users } from './db/schema.ts';
import { createSignup, DuplicateEmail } from './signups.ts';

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

	test('a login takes over the RSVP made with its email, once', async () => {
		const signup = await insertSignup({ ref: 'hourofai' });
		const login = await recordLogin(
			{ sub: 'hca-1', slackId: null, email: 'ADA@example.com', givenName: 'Ada' },
			{ ref: 'other' }
		);
		expect(login.id).toBe(signup.id);
		const linked = await findSignup(signup.id);
		expect([linked.hcaSub, linked.ref]).toEqual(['hca-1', 'hourofai']);
		expect(linked.emailVerifiedAt).toBeInstanceOf(Date);

		expect((await recordLogin({ sub: 'hca-1', slackId: null, email: 'new@example.com', givenName: 'Ada' })).id).toBe(
			signup.id
		);
		expect(
			(await recordLogin({ sub: 'hca-2', slackId: null, email: 'ada@example.com', givenName: 'Ada' })).id
		).not.toBe(signup.id);
	});

	test('a login keeps the address Hack Club Auth has, and one without it changes nothing', async () => {
		const identity = { sub: 'hca-1', slackId: null, email: 'ada@example.com', givenName: 'Ada' };
		const shipping = { ...EMPTY_SHIPPING, ship_name: 'Ada', address_line1: '15 Falls Rd' };
		expect((await recordLogin({ ...identity, shipping })).hcaShipping).toEqual(shipping);
		expect((await recordLogin(identity)).hcaShipping).toEqual(shipping);
		expect((await recordLogin({ ...identity, shipping: null })).hcaShipping).toEqual(shipping);
		const moved = { ...shipping, address_line1: '1 Main St' };
		expect((await recordLogin({ ...identity, shipping: moved })).hcaShipping).toEqual(moved);
	});

	test("a stranger's RSVP never writes to a row someone has logged in to", async () => {
		const login = await recordLogin({ sub: 'hca-1', slackId: null, email: 'ada@example.com', givenName: 'Ada' });
		await expect(createSignup(values('ada@example.com'), extra)).rejects.toBeInstanceOf(DuplicateEmail);
		expect((await findSignup(login.id)).projectUrl).toBe('');

		const mine = await createSignup(values('ada@example.com'), { ...extra, sub: 'hca-1' });
		expect([mine.id, mine.projectUrl]).toEqual([login.id, PROJECT]);
		await expect(createSignup(values('ada@example.com'), { ...extra, sub: 'hca-1' })).rejects.toBeInstanceOf(
			DuplicateEmail
		);
	});

	test('stats leave out excluded signups and lowercase the ref', async () => {
		const rsvp = validateSignup(readSignupForm(formOf({ email: 'grace@example.com' })), { form: 'rsvp' }).values;
		await createSignup(rsvp, { ...extra, attribution: { ref: 'HourOfAI' } });
		await createSignup(values('ada@example.com'), extra);
		const lin = await createSignup(values('lin@example.com'), extra);
		await setTest(lin.id, true);

		expect(await statsSignups()).toEqual([
			{ ref: 'hourofai', has_project: false },
			{ ref: null, has_project: true }
		]);
	});

	test("an admin's source beats the rules, empty means Unknown, and the ref they came with stays", async () => {
		const rsvp = await insertSignup({ ref: 'hourofai' });
		await recordLogin({ sub: 'hca-1', slackId: null, email: 'ada@example.com', givenName: 'Ada' }, { ref: 'other' });
		const read = async () =>
			(
				await db.execute<{ ref: string | null; source: string | null }>(
					sql`select credited_ref(u) as ref, source_detail(u) as source from users u where id = ${rsvp.id}`
				)
			)[0];
		expect(await read()).toEqual({ ref: 'hourofai', source: 'hourofai' });
		await db.update(users).set({ sourceOverride: 'codeai' }).where(eq(users.id, rsvp.id));
		expect(await read()).toEqual({ ref: 'hourofai', source: 'codeai' });
		await db.update(users).set({ sourceOverride: '' }).where(eq(users.id, rsvp.id));
		expect(await read()).toEqual({ ref: 'hourofai', source: null });
	});
});
