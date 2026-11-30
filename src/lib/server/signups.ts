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

/**
 * Saves a checked signup. A repeat email (any case) throws DuplicateEmail: the public forms never change a signup,
 * with one exception: one with just an email (from the landing page's email boxes: no project yet) is filled in by a
 * later /signup or /stickers with the same email, since that's the same as signing up then. (Its first ref/utm stay.)
 */
export async function createSignup(
	values: SignupValues,
	extra: { attribution: Attribution; ip: string | null; userAgent: string | null }
): Promise<Signup> {
	const { attribution: a } = extra;
	const details = {
		firstName: values.first_name ?? '',
		projectUrl: values.project_url ?? '',
		projectLab: values.project_lab ?? '',
		projectId: values.project_id ?? '',
		ageConfirmed: values.age_confirmed,
		...address(values),
		ip: extra.ip,
		userAgent: extra.userAgent?.slice(0, 500) ?? null
	};
	const attribution = {
		ref: a.ref ?? null,
		utmSource: a.utm_source ?? null,
		utmMedium: a.utm_medium ?? null,
		utmCampaign: a.utm_campaign ?? null,
		utmTerm: a.utm_term ?? null,
		utmContent: a.utm_content ?? null
	};
	try {
		const [signup] = await db
			.insert(signups)
			.values({ email: values.email, ...details, ...attribution })
			.returning();
		return signup;
	} catch (error) {
		if (!isUniqueViolation(error) && !isUniqueViolation((error as { cause?: unknown }).cause)) throw error;
	}
	if (values.project_url) {
		const [filled] = await db
			.update(signups)
			.set({
				...details,
				ref: sql`coalesce(${signups.ref}, ${attribution.ref})`,
				utmSource: sql`coalesce(${signups.utmSource}, ${attribution.utmSource})`,
				utmMedium: sql`coalesce(${signups.utmMedium}, ${attribution.utmMedium})`,
				utmCampaign: sql`coalesce(${signups.utmCampaign}, ${attribution.utmCampaign})`,
				utmTerm: sql`coalesce(${signups.utmTerm}, ${attribution.utmTerm})`,
				utmContent: sql`coalesce(${signups.utmContent}, ${attribution.utmContent})`,
				updatedAt: new Date()
			})
			.where(and(sql`lower(${signups.email}) = lower(${values.email})`, eq(signups.projectUrl, '')))
			.returning();
		if (filled) return filled;
	}
	throw new DuplicateEmail();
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
