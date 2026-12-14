import { redirect } from '@sveltejs/kit';
import { eq, sql } from 'drizzle-orm';
import type { Attribution } from '#lib/attribution.ts';
import { SHIPPING_FIELDS, type Shipping } from '#lib/signup-form.ts';
import { NOT_USERNAME_CHARACTERS, usernameFormatProblem } from '#lib/username.ts';
import { db } from './db/index.ts';
import { type User, users } from './db/schema.ts';

export const BIO_MAX = 500;
export const LOCATION_MAX = 60;
const RESERVED = new Set(['admin', 'explorables', 'hackclub', 'orpheus', 'heidi', 'staff', 'mod', 'moderator']);

export const findAccount = async (hcaSub: string): Promise<User | null> =>
	(await db.select().from(users).where(eq(users.hcaSub, hcaSub)).limit(1))[0] ?? null;

export const findAccountByUsername = async (username: string): Promise<User | null> =>
	(await db.select().from(users).where(sql`lower(${users.username}) = ${username.toLowerCase()}`).limit(1))[0] ?? null;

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

export async function createAccount(
	identity: { sub: string; slackId: string | null },
	username: string,
	attribution: Attribution = {}
) {
	const { ref, utm_source, utm_medium, utm_campaign, utm_term, utm_content } = attribution;
	const [user] = await db
		.insert(users)
		.values({
			hcaSub: identity.sub,
			slackId: identity.slackId,
			username,
			ref,
			utmSource: utm_source,
			utmMedium: utm_medium,
			utmCampaign: utm_campaign,
			utmTerm: utm_term,
			utmContent: utm_content
		})
		.onConflictDoNothing({ target: users.hcaSub })
		.returning();
	return user ?? (await findAccount(identity.sub));
}

export async function updateProfile(
	userId: string,
	values: Partial<Pick<User, 'username' | 'bio' | 'location' | 'featuredProjectId' | 'pioneerAt' | 'talkAbout'>>
) {
	await db
		.update(users)
		.set({ ...values, updatedAt: new Date() })
		.where(eq(users.id, userId));
}

// logged in through Hack Club Auth and has picked a username
export function requireAccount(locals: App.Locals, url: URL): User {
	const next = encodeURIComponent(url.pathname + url.search);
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
