import { redirect } from '@sveltejs/kit';
import { and, DrizzleQueryError, eq, isNotNull, sql } from 'drizzle-orm';
import postgres from 'postgres';
import { type Attribution, firstVisitDate } from '#lib/attribution.ts';
import { SHIPPING_FIELDS, type Shipping } from '#lib/signup-form.ts';
import { NOT_USERNAME_CHARACTERS, usernameFormatProblem } from '#lib/username.ts';
import { db } from './db/index.ts';
import { type Person, type User, users } from './db/schema.ts';
import type { HcaIdentity } from './hca.ts';

export const BIO_MAX = 500;
export const LOCATION_MAX = 60;
const RESERVED = new Set(['admin', 'explorables', 'hackclub', 'orpheus', 'heidi', 'staff', 'mod', 'moderator']);

const welcomed = isNotNull(users.welcomedAt);

export const isUniqueViolation = (error: unknown) =>
	error instanceof DrizzleQueryError && error.cause instanceof postgres.PostgresError && error.cause.code === '23505';

export const findAccount = async (hcaSub: string) =>
	((
		await db
			.select()
			.from(users)
			.where(and(eq(users.hcaSub, hcaSub), welcomed))
			.limit(1)
	)[0] as User | undefined) ?? null;

export const findAccountByUsername = async (username: string) =>
	((
		await db
			.select()
			.from(users)
			.where(and(sql`lower(${users.username}) = ${username.toLowerCase()}`, welcomed))
			.limit(1)
	)[0] as User | undefined) ?? null;

export const findAccountBySlackId = async (slackId: string) =>
	((
		await db
			.select()
			.from(users)
			.where(and(eq(users.slackId, slackId.toUpperCase()), welcomed))
			.orderBy(users.welcomedAt)
			.limit(1)
	)[0] as User | undefined) ?? null;

export async function usernameProblem(username: string, currentUserId?: string): Promise<string | null> {
	const formatProblem = usernameFormatProblem(username);
	if (formatProblem) return formatProblem;
	if (RESERVED.has(username.toLowerCase())) return 'That username is taken.';
	const existing = await findAccountByUsername(username);
	if (existing && existing.id !== currentUserId) return 'That username is taken.';
	return null;
}

// the name as given, or numbered if someone has it already
export async function freeUsername(base: string): Promise<string> {
	const name = base.replace(NOT_USERNAME_CHARACTERS, '').slice(0, 17);
	if (name.length < 3) return '';
	for (let n = 1; n < 100; n++) {
		const candidate = n === 1 ? name : `${name}${n}`;
		if (!(await usernameProblem(candidate))) return candidate;
	}
	return '';
}

type Identity = Pick<
	HcaIdentity,
	'sub' | 'slackId' | 'email' | 'givenName' | 'familyName' | 'birthdate' | 'verificationStatus' | 'yswsEligible'
>;

const attributionColumns = (a: Attribution) => ({
	ref: a.ref,
	utmSource: a.utm_source,
	utmMedium: a.utm_medium,
	utmCampaign: a.utm_campaign,
	utmTerm: a.utm_term,
	utmContent: a.utm_content,
	firstReferrer: a.referrer,
	firstLanding: a.landing,
	firstVisitAt: firstVisitDate(a)
});

// every login has a row, so people who never finish /welcome are still counted and reachable
export async function recordLogin(identity: Identity, attribution: Attribution = {}): Promise<Person> {
	const now = new Date();
	// an RSVP made with this email becomes their row
	await db
		.update(users)
		.set({ hcaSub: identity.sub, firstLoginAt: now, emailVerifiedAt: now, updatedAt: now })
		.where(
			and(
				sql`${users.id} = (select id from users where hca_sub is null and lower(email) = ${identity.email.toLowerCase()} limit 1)`,
				sql`not exists (select 1 from users where hca_sub = ${identity.sub})`
			)
		)
		.catch((error) => {
			// a second tab logging in at the same moment already claimed it
			if (!isUniqueViolation(error)) throw error;
		});
	const [row] = await db
		.insert(users)
		.values({
			hcaSub: identity.sub,
			slackId: identity.slackId,
			email: identity.email,
			firstName: identity.givenName,
			lastName: identity.familyName,
			birthdate: identity.birthdate,
			verificationStatus: identity.verificationStatus,
			yswsEligible: identity.yswsEligible,
			firstLoginAt: now,
			emailVerifiedAt: now,
			...attributionColumns(attribution)
		})
		.onConflictDoUpdate({
			target: users.hcaSub,
			set: {
				slackId: sql`coalesce(excluded.slack_id, ${users.slackId})`,
				email: sql`excluded.email`,
				firstName: sql`coalesce(excluded.first_name, ${users.firstName})`,
				firstLoginAt: sql`coalesce(${users.firstLoginAt}, excluded.first_login_at)`,
				emailVerifiedAt: sql`coalesce(${users.emailVerifiedAt}, excluded.email_verified_at)`,
				// a session doesn't carry these, so finishing /welcome mustn't blank them
				lastName: sql`coalesce(excluded.last_name, ${users.lastName})`,
				birthdate: sql`coalesce(excluded.birthdate, ${users.birthdate})`,
				verificationStatus: sql`coalesce(excluded.verification_status, ${users.verificationStatus})`,
				yswsEligible: sql`coalesce(excluded.ysws_eligible, ${users.yswsEligible})`,
				// the first ref we saw wins
				ref: sql`coalesce(${users.ref}, excluded.ref)`,
				utmSource: sql`coalesce(${users.utmSource}, excluded.utm_source)`,
				utmMedium: sql`coalesce(${users.utmMedium}, excluded.utm_medium)`,
				utmCampaign: sql`coalesce(${users.utmCampaign}, excluded.utm_campaign)`,
				utmTerm: sql`coalesce(${users.utmTerm}, excluded.utm_term)`,
				utmContent: sql`coalesce(${users.utmContent}, excluded.utm_content)`,
				// an RSVP's first visit came first
				firstReferrer: sql`case when ${users.firstVisitAt} is null then excluded.first_referrer else ${users.firstReferrer} end`,
				firstLanding: sql`case when ${users.firstVisitAt} is null then excluded.first_landing else ${users.firstLanding} end`,
				firstVisitAt: sql`coalesce(${users.firstVisitAt}, excluded.first_visit_at)`,
				updatedAt: new Date()
			}
		})
		.returning();
	return row;
}

export async function createAccount(identity: Identity, username: string, attribution: Attribution = {}) {
	const login = await recordLogin(identity, attribution);
	const [user] = await db
		.update(users)
		.set({ username, welcomedAt: new Date(), updatedAt: new Date() })
		.where(and(eq(users.id, login.id), sql`${users.welcomedAt} is null`))
		.returning();
	return (user as User | undefined) ?? (await findAccount(identity.sub));
}

export async function updateProfile(
	userId: string,
	values: Partial<
		Pick<User, 'username' | 'bio' | 'bioBlocks' | 'location' | 'featuredProjectId' | 'pioneerAt' | 'talkAbout'>
	>
) {
	await db
		.update(users)
		.set({ ...values, updatedAt: new Date() })
		.where(eq(users.id, userId));
}

// logged in through Hack Club Auth and has picked a username
export function requireAccount(locals: App.Locals, url: URL): User {
	const next = encodeURIComponent(`${url.pathname}${url.search}`);
	if (!locals.user) redirect(303, `/login?next=${next}`);
	if (!locals.account) redirect(303, `/welcome?next=${next}`);
	return locals.account;
}

const SHIPPING_COLUMNS = {
	ship_name: 'shipName',
	address_line1: 'addressLine1',
	address_line2: 'addressLine2',
	city: 'city',
	state: 'state',
	postal_code: 'postalCode',
	country: 'country',
	phone: 'phone'
} as const;

export const accountShipping = (account: User): Shipping =>
	Object.fromEntries(SHIPPING_FIELDS.map((field) => [field, account[SHIPPING_COLUMNS[field]]])) as Shipping;

export async function saveShipping(userId: string, shipping: Shipping) {
	await db
		.update(users)
		.set({
			...Object.fromEntries(SHIPPING_FIELDS.map((field) => [SHIPPING_COLUMNS[field], shipping[field]])),
			updatedAt: new Date()
		})
		.where(eq(users.id, userId));
}
