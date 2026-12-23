import { SHIRT } from '#lib/server/prize-list.ts';
import { claimCounts, claimsOf, findPrize, listPrizes, shirtListing, tokensOf } from '#lib/server/prizes.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const [prizes, counts] = await Promise.all([listPrizes(), claimCounts()]);
	const account = locals.account;
	const claimed = await findPrize(url.searchParams.get('claimed') ?? '');
	const shirt = await shirtListing(account?.id ?? null);
	return {
		q: url.searchParams.get('q')?.trim() ?? '',
		prizes: prizes.map((prize) => ({
			...prize,
			popularity: counts[prize.slug] ?? 0,
			...(prize.slug === SHIRT ? shirt : { label: null, locked: false })
		})),
		tokens: account ? await tokensOf(account.id) : null,
		claims: account ? await claimsOf(account.id) : [],
		claimed: claimed?.name ?? null
	};
};
