import { and, DrizzleQueryError, eq, isNull, sql } from 'drizzle-orm';
import postgres from 'postgres';
import type { Attribution } from '#lib/attribution.ts';
import type { SignupValues } from '#lib/signup-form.ts';
import { db } from './db/index.ts';
import { type Signup, signups } from './db/schema.ts';

export class DuplicateEmail extends Error {}

const isUniqueViolation = (error: unknown) =>
	error instanceof DrizzleQueryError && error.cause instanceof postgres.PostgresError && error.cause.code === '23505';

const address = (values: SignupValues) => ({
	addressLine1: values.address_line1,
	addressLine2: values.address_line2,
	city: values.city,
	state: values.state,
	postalCode: values.postal_code,
	country: values.country
});

// a repeat email throws DuplicateEmail, except that a project fills in an email-only signup (keeping its ref and utm)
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
		if (!isUniqueViolation(error)) throw error;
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

export async function updateSignup(id: string, values: SignupValues): Promise<void> {
	await db
		.update(signups)
		.set({
			projectUrl: values.project_url ?? '',
			projectLab: values.project_lab ?? '',
			projectId: values.project_id ?? '',
			...address(values),
			updatedAt: new Date()
		})
		.where(eq(signups.id, id));
}

// the signup linked to `sub`, else the unlinked one with this verified email, which gets linked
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

export async function setExcludedFromStats(id: string, excluded: boolean): Promise<void> {
	await db.update(signups).set({ excludedFromStats: excluded }).where(eq(signups.id, id));
}
