import { sql } from 'drizzle-orm';
import { EMPTY_SHIPPING, type Shipping } from '#lib/signup-form.ts';
import { accountShipping, saveShipping } from './accounts.ts';
import { db } from './db/index.ts';
import type { User } from './db/schema.ts';
import { prizeClaims } from './db/schema.ts';
import type { HcaIdentity } from './hca.ts';
import { PRIZES, type Prize, SHIRT, SHIRT_DEADLINE } from './prize-list.ts';

export const listPrizes = async () => PRIZES;
export const findPrize = async (slug: string) => (await listPrizes()).find((prize) => prize.slug === slug);

const TOKENS = (userId: string) => sql`
	select
		coalesce(sum(s.tokens), 0)::int as earned,
		count(distinct s.project_id)::int as projects,
		(select coalesce(sum(c.tokens), 0)::int from prize_claims c where c.user_id = ${userId}) as spent
	from ships s join project_authors pa on pa.project_id = s.project_id
	where pa.user_id = ${userId} and s.decision = 'approved' and s.tokens is not null`;

type Tokens = { earned: number; projects: number; spent: number };

type Db = Pick<typeof db, 'execute'>;

/** whether they have an approved ship from before the deadline, and whether they've had their free shirt */
async function shirtState(userId: string, conn: Db = db) {
	const [row] = await conn.execute<{ early: boolean; claimed: boolean }>(sql`
		select exists (
			select 1 from ships s join project_authors pa on pa.project_id = s.project_id
			where pa.user_id = ${userId} and s.decision = 'approved' and s.created_at < ${SHIRT_DEADLINE.toISOString()}
		) as early, exists (
			select 1 from prize_claims c where c.user_id = ${userId} and c.prize = ${SHIRT} and c.tokens = 0
		) as claimed`);
	return row;
}

const freeShirt = async (userId: string, conn: Db = db) => {
	const { early, claimed } = await shirtState(userId, conn);
	return early && !claimed;
};

/** what the prize costs this user, which for the shirt can be nothing */
export async function costOf(userId: string, prize: Prize, conn: Db = db) {
	return prize.slug === SHIRT && (await freeShirt(userId, conn)) ? 0 : prize.tokens;
}

export async function tokensOf(userId: string) {
	const [row] = await db.execute<Tokens>(TOKENS(userId));
	return { ...row, left: row.earned - row.spent };
}

export async function claimCounts(): Promise<Record<string, number>> {
	const rows = await db.execute<{ prize: string; n: number }>(
		sql`select prize, sum(quantity)::int as n from prize_claims group by prize`
	);
	return Object.fromEntries(rows.map((row) => [row.prize, row.n]));
}

export async function claimsOf(userId: string) {
	return db.execute<{ prize: string; quantity: number }>(sql`
		select prize, sum(quantity)::int as quantity from prize_claims
		where user_id = ${userId} group by prize order by min(created_at)`);
}

/** the account's saved shipping, else Hack Club Auth's over the RSVP's address */
export function shippingOf(account: User, login: HcaIdentity | null): Shipping {
	const saved = accountShipping(account);
	if (saved.address_line1) return saved;
	const fromRsvp = account.rsvpAddressLine1
		? {
				address_line1: account.rsvpAddressLine1,
				address_line2: account.rsvpAddressLine2,
				city: account.rsvpCity,
				state: account.rsvpState,
				postal_code: account.rsvpPostalCode,
				country: account.rsvpCountry
			}
		: {};
	const known = Object.fromEntries(Object.entries(login?.shipping ?? {}).filter(([, value]) => value));
	return { ...EMPTY_SHIPPING, ...fromRsvp, ...known };
}

/**
 * how the prizes list shows the shirt: until the deadline it's free for now to those who shipped in time, and locked
 * for everyone who hasn't yet; after it, free to those it's free for. A null label shows the token cost.
 */
export async function shirtListing(
	userId: string | null,
	now = new Date()
): Promise<{ label: string | null; locked: boolean }> {
	const { early, claimed } = userId ? await shirtState(userId) : { early: false, claimed: false };
	if (early && !claimed) return { label: now < SHIRT_DEADLINE ? 'free for now' : 'free', locked: false };
	if (now < SHIRT_DEADLINE && !early) return { label: 'Ship now to claim', locked: true };
	return { label: null, locked: false };
}

/** records one prize if the user has the tokens for it, else returns false */
export async function claimPrize(userId: string, prize: Prize, shipping: Shipping, size: string | null = null) {
	const claimed = await db.transaction(async (tx) => {
		await tx.execute(sql`select 1 from users where id = ${userId} for update`);
		const [tokens] = await tx.execute<Tokens>(TOKENS(userId));
		const cost = await costOf(userId, prize, tx);
		if (cost > tokens.earned - tokens.spent) return false;
		await tx.insert(prizeClaims).values({
			userId,
			prize: prize.slug,
			quantity: 1,
			tokens: cost,
			size,
			shipName: shipping.ship_name ?? '',
			addressLine1: shipping.address_line1 ?? '',
			addressLine2: shipping.address_line2,
			city: shipping.city ?? '',
			state: shipping.state ?? '',
			postalCode: shipping.postal_code ?? '',
			country: shipping.country ?? '',
			phone: shipping.phone ?? ''
		});
		return true;
	});
	if (claimed) await saveShipping(userId, shipping);
	return claimed;
}
