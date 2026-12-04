import { error, redirect } from '@sveltejs/kit';
import { clearClaims, grantTokens, resetAccount } from '#lib/server/dev-tools.ts';
import { dev } from '$app/env';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	if (!dev) error(404, 'Not Found');
	redirect(303, '/');
};

const mine = (locals: App.Locals) => {
	if (!dev) error(404, 'Not Found');
	if (!locals.account) error(400, 'Pick a username first.');
	return locals.account;
};

export const actions: Actions = {
	reset: async ({ locals }) => {
		await resetAccount(mine(locals).id);
		redirect(303, '/welcome?next=%2Fexplore');
	},
	tokens: async ({ locals, request }) => {
		const tokens = Number((await request.formData()).get('tokens'));
		if (!Number.isInteger(tokens) || tokens < 1 || tokens > 100) error(400, 'Between 1 and 100.');
		await grantTokens(mine(locals).id, tokens);
	},
	claims: async ({ locals }) => {
		await clearClaims(mine(locals).id);
	}
};
