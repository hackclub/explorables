import { error, fail, redirect } from '@sveltejs/kit';
import { requireAccount } from '#lib/server/accounts.ts';
import { claimPrize, findPrize, shippingOf, tokensOf } from '#lib/server/prizes.ts';
import { readShipping, validateShipping } from '#lib/signup-form.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, params }) => {
	const account = requireAccount(locals, url);
	const prize = await findPrize(params.slug);
	if (!prize) error(404, 'No prize by that name.');
	return {
		prize,
		tokens: await tokensOf(account.id),
		shipping: await shippingOf(account, locals.user)
	};
};

export const actions: Actions = {
	default: async ({ request, locals, url, params }) => {
		const account = requireAccount(locals, url);
		const prize = await findPrize(params.slug);
		if (!prize) error(404, 'No prize by that name.');
		const shipping = readShipping(await request.formData());
		const errors = validateShipping(shipping);
		if (Object.keys(errors).length) return fail(422, { shipping, errors, problem: null });
		if (!(await claimPrize(account.id, prize, shipping))) {
			return fail(409, { shipping, errors, problem: "You don't have enough tokens for this one yet." });
		}
		redirect(303, `/prizes?claimed=${prize.slug}`);
	}
};
