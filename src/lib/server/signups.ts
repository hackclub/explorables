import { and, eq, isNull, sql } from 'drizzle-orm';
import type { Attribution } from '#lib/attribution.ts';
import type { SignupValues } from '#lib/signup-form.ts';
import { db } from './db/index.ts';
import { type Signup, signups } from './db/schema.ts';

// Part 1 waitlist signups. The public form creates one (signup-form.ts checks it); /status edits the rest after
// logging in with Hack Club Auth.

export class DuplicateEmail extends Error {}

const isUniqueViolation = (error: unknown) =>
	typeof error === 'object' && error !== null && 'code' in error && error.code === '23505';

const address = (values: SignupValues) => ({
	addressLine1: values.address_line1,
	addressLine2: values.address_line2,
	city: values.city,
	state: values.state,
	postalCode: values.postal_code,
	country: values.country
});

/** Saves a checked signup. A repeat email (any case) throws DuplicateEmail: the public form never updates a row. */
export async function createSignup(
	values: SignupValues,
	extra: { attribution: Attribution; ip: string | null; userAgent: string | null }
): Promise<Signup> {
	const { attribution: a } = extra;
	try {
		const [signup] = await db
			.insert(signups)
			.values({
				firstName: values.first_name ?? '',
				email: values.email,
				projectUrl: values.project_url ?? '',
				projectLab: values.project_lab ?? '',
				projectId: values.project_id ?? '',
				ageConfirmed: values.age_confirmed,
				...address(values),
				ref: a.ref ?? null,
				utmSource: a.utm_source ?? null,
				utmMedium: a.utm_medium ?? null,
				utmCampaign: a.utm_campaign ?? null,
				utmTerm: a.utm_term ?? null,
				utmContent: a.utm_content ?? null,
				ip: extra.ip,
				userAgent: extra.userAgent?.slice(0, 500) ?? null
			})
			.returning();
		return signup;
	} catch (error) {
		if (isUniqueViolation(error) || isUniqueViolation((error as { cause?: unknown }).cause)) {
			throw new DuplicateEmail();
		}
		throw error;
	}
}

/** Edits from /status: name, project and sticker address. */
export async function updateSignup(id: string, values: SignupValues): Promise<void> {
	await db
		.update(signups)
		.set({
			firstName: values.first_name ?? '',
			projectUrl: values.project_url ?? '',
			projectLab: values.project_lab ?? '',
			projectId: values.project_id ?? '',
			...address(values),
			updatedAt: new Date()
		})
		.where(eq(signups.id, id));
}

/**
 * The signup belonging to a Hack Club Auth account: the one already linked to its sub, or else the unlinked signup
 * with the account's (verified) email, which gets linked now. Null if neither exists.
 */
export async function signupForLogin({ sub, email }: { sub: string; email: string }): Promise<Signup | null> {
	const [linked] = await db.select().from(signups).where(eq(signups.hcaSub, sub)).limit(1);
	if (linked) return linked;
	const now = new Date();
	const [claimed] = await db
		.update(signups)
		.set({ hcaSub: sub, emailVerifiedAt: now, updatedAt: now })
		.where(and(isNull(signups.hcaSub), sql`lower(${signups.email}) = ${email.toLowerCase()}`))
		.returning();
	return claimed ?? null;
}
