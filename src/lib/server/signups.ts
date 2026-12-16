import { and, DrizzleQueryError, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import postgres from 'postgres';
import { type Attribution, firstVisitDate } from '#lib/attribution.ts';
import type { SignupValues } from '#lib/signup-form.ts';
import { db } from './db/index.ts';
import { users } from './db/schema.ts';
import { type Rsvp, rsvpOf } from './rsvp.ts';

export class DuplicateEmail extends Error {}

const isUniqueViolation = (error: unknown) =>
	error instanceof DrizzleQueryError && error.cause instanceof postgres.PostgresError && error.cause.code === '23505';

const project = (values: SignupValues) => ({
	hourOfAiUrl: values.project_url,
	hourOfAiLab: values.project_lab,
	hourOfAiId: values.project_id
});

const address = (values: SignupValues) => ({
	rsvpAddressLine1: values.address_line1,
	rsvpAddressLine2: values.address_line2,
	rsvpCity: values.city,
	rsvpState: values.state,
	rsvpPostalCode: values.postal_code,
	rsvpCountry: values.country
});

const attributionOf = (a: Attribution) => ({
	rsvpRef: a.ref ?? null,
	rsvpUtmSource: a.utm_source ?? null,
	rsvpUtmMedium: a.utm_medium ?? null,
	rsvpUtmCampaign: a.utm_campaign ?? null,
	rsvpUtmTerm: a.utm_term ?? null,
	rsvpUtmContent: a.utm_content ?? null
});

const firstVisitOf = (a: Attribution) => ({
	firstReferrer: a.referrer ?? null,
	firstLanding: a.landing ?? null,
	firstVisitAt: firstVisitDate(a)
});

// fills in the first visit only if none is known
const keepFirstVisit = (v: ReturnType<typeof firstVisitOf>) => ({
	firstReferrer: sql`case when ${users.firstVisitAt} is null then ${v.firstReferrer}::text else ${users.firstReferrer} end`,
	firstLanding: sql`case when ${users.firstVisitAt} is null then ${v.firstLanding}::text else ${users.firstLanding} end`,
	firstVisitAt: sql`coalesce(${users.firstVisitAt}, ${v.firstVisitAt?.toISOString() ?? null}::timestamptz)`
});

// keeps the first ref and utm, from the email-only RSVP a project fills in
const keepAttribution = (a: ReturnType<typeof attributionOf>) => ({
	rsvpRef: sql`coalesce(${users.rsvpRef}, ${a.rsvpRef})`,
	rsvpUtmSource: sql`coalesce(${users.rsvpUtmSource}, ${a.rsvpUtmSource})`,
	rsvpUtmMedium: sql`coalesce(${users.rsvpUtmMedium}, ${a.rsvpUtmMedium})`,
	rsvpUtmCampaign: sql`coalesce(${users.rsvpUtmCampaign}, ${a.rsvpUtmCampaign})`,
	rsvpUtmTerm: sql`coalesce(${users.rsvpUtmTerm}, ${a.rsvpUtmTerm})`,
	rsvpUtmContent: sql`coalesce(${users.rsvpUtmContent}, ${a.rsvpUtmContent})`
});

type Extra = { attribution: Attribution; ip: string | null; userAgent: string | null; sub?: string | null };

/** throws DuplicateEmail for a repeat email, unless a project fills in an email-only RSVP */
export async function createSignup(values: SignupValues, extra: Extra): Promise<Rsvp> {
	const details = {
		...project(values),
		ageConfirmed: values.age_confirmed,
		...address(values),
		ip: extra.ip,
		userAgent: extra.userAgent?.slice(0, 500) ?? null
	};
	const attribution = attributionOf(extra.attribution);
	const firstVisit = firstVisitOf(extra.attribution);
	const now = new Date();

	if (extra.sub) {
		const [mine] = await db
			.update(users)
			.set({
				...details,
				...attribution,
				...keepFirstVisit(firstVisit),
				firstName: sql`coalesce(${users.firstName}, ${values.first_name})`,
				rsvpAt: now,
				updatedAt: now
			})
			.where(and(eq(users.hcaSub, extra.sub), isNull(users.rsvpAt)))
			.returning();
		if (mine) return rsvpOf(mine);
		if (values.project_url) {
			const [filled] = await db
				.update(users)
				.set({ ...details, ...keepAttribution(attribution), ...keepFirstVisit(firstVisit), updatedAt: now })
				.where(and(eq(users.hcaSub, extra.sub), isNull(users.hourOfAiUrl)))
				.returning();
			if (filled) return rsvpOf(filled);
		}
		throw new DuplicateEmail();
	}

	const [loggedIn] = await db
		.select({ id: users.id })
		.from(users)
		.where(and(sql`lower(${users.email}) = lower(${values.email})`, isNotNull(users.hcaSub)))
		.limit(1);
	if (loggedIn) throw new DuplicateEmail();

	try {
		const [row] = await db
			.insert(users)
			.values({
				email: values.email,
				firstName: values.first_name,
				...details,
				...attribution,
				...firstVisit,
				rsvpAt: now
			})
			.returning();
		return rsvpOf(row);
	} catch (error) {
		if (!isUniqueViolation(error)) throw error;
	}
	if (values.project_url) {
		const [filled] = await db
			.update(users)
			.set({
				...details,
				firstName: values.first_name,
				...keepAttribution(attribution),
				...keepFirstVisit(firstVisit),
				updatedAt: now
			})
			.where(and(sql`lower(${users.email}) = lower(${values.email})`, isNull(users.hcaSub), isNull(users.hourOfAiUrl)))
			.returning();
		if (filled) return rsvpOf(filled);
	}
	throw new DuplicateEmail();
}

export async function updateSignup(id: string, values: SignupValues): Promise<void> {
	await db
		.update(users)
		.set({ ...project(values), ...address(values), updatedAt: new Date() })
		.where(eq(users.id, id));
}
