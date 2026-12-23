import { error, fail, redirect } from '@sveltejs/kit';
import { requireAccount } from '#lib/server/accounts.ts';
import { claimPrize, costOf, findPrize, shippingOf, tokensOf } from '#lib/server/prizes.ts';
import { readShipping, validateShipping } from '#lib/signup-form.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, params }) => {
	const account = requireAccount(locals, url);
	const prize = await findPrize(params.slug);
	if (!prize) error(404, 'No prize by that name.');
	return {
		prize,
		cost: await costOf(account.id, prize),
		tokens: await tokensOf(account.id),
		shipping: shippingOf(account, locals.user)
	};
};

export const actions: Actions = {
	default: async ({ request, locals, url, params }) => {
		const account = requireAccount(locals, url);
		const prize = await findPrize(params.slug);
		if (!prize) error(404, 'No prize by that name.');
		const form = await request.formData();
		const shipping = readShipping(form);
		const errors = validateShipping(shipping);
		const size = prize.sizes ? String(form.get('size') ?? '') : null;
		const sizeError = size !== null && !prize.sizes?.includes(size) ? 'Pick a size.' : null;
		if (Object.keys(errors).length || sizeError) return fail(422, { shipping, size, errors, sizeError, problem: null });
		if (!(await claimPrize(account.id, prize, shipping, size))) {
			return fail(409, {
				shipping,
				size,
				errors,
				sizeError,
				problem: "You don't have enough tokens for this one yet."
			});
		}
		redirect(303, `/prizes?claimed=${prize.slug}`);
	}
};
