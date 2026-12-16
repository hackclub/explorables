import { sql } from 'drizzle-orm';
import { EMPTY_SHIPPING, type Shipping } from '#lib/signup-form.ts';
import { accountShipping, saveShipping } from './accounts.ts';
import { db } from './db/index.ts';
import type { User } from './db/schema.ts';
import { prizeClaims } from './db/schema.ts';
import type { HcaIdentity } from './hca.ts';
import { PRIZES, type Prize } from './prize-list.ts';
import { signupForLogin } from './signups.ts';

// async so the list can move into the database without touching callers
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

/** the account's saved shipping, else Hack Club Auth's over the RSVP signup's address */
export async function shippingOf(account: User, login: HcaIdentity | null): Promise<Shipping> {
	const saved = accountShipping(account);
	if (saved.address_line1) return saved;
	const signup = login && (await signupForLogin(login));
	const fromSignup = signup?.addressLine1
		? {
				address_line1: signup.addressLine1,
				address_line2: signup.addressLine2,
				city: signup.city,
				state: signup.state,
				postal_code: signup.postalCode,
				country: signup.country
			}
		: {};
	const known = Object.fromEntries(Object.entries(login?.shipping ?? {}).filter(([, value]) => value));
	return { ...EMPTY_SHIPPING, ...fromSignup, ...known };
}

/** records one prize if the user has the tokens for it, else returns false */
export async function claimPrize(userId: string, prize: Prize, shipping: Shipping) {
	const claimed = await db.transaction(async (tx) => {
		await tx.execute(sql`select 1 from users where id = ${userId} for update`);
		const [tokens] = await tx.execute<Tokens>(TOKENS(userId));
		if (prize.tokens > tokens.earned - tokens.spent) return false;
		await tx.insert(prizeClaims).values({
			userId,
			prize: prize.slug,
			quantity: 1,
			tokens: prize.tokens,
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
