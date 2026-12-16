import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { requireAccount, saveShipping } from '#lib/server/accounts.ts';
import { db } from '#lib/server/db/index.ts';
import { users } from '#lib/server/db/schema.ts';
import { shippingOf } from '#lib/server/prizes.ts';
import { signupForLogin, updateSignup } from '#lib/server/signups.ts';
import { connectConfigured, openToken, slack } from '#lib/server/slack.ts';
import { readShipping, readSignupForm, SHIPPING_FIELDS, validateShipping, validateSignup } from '#lib/signup-form.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const account = requireAccount(locals, url);
	return {
		signup: await signupOf(locals.user),
		shipping: await shippingOf(account, locals.user),
		slack: connectConfigured() ? { connected: Boolean(account.slackToken) } : null
	};
};

async function signupOf(user: App.Locals['user']) {
	const signup = user && (await signupForLogin(user));
	return (
		signup && {
			project_link: signup.projectUrl,
			address_line1: signup.addressLine1,
			address_line2: signup.addressLine2,
			city: signup.city,
			state: signup.state,
			postal_code: signup.postalCode,
			country: signup.country
		}
	);
}

export const actions: Actions = {
	shipping: async ({ locals, request, url }) => {
		const account = requireAccount(locals, url);
		const shipping = readShipping(await request.formData());
		const shippingErrors = SHIPPING_FIELDS.some((field) => shipping[field]) ? validateShipping(shipping) : {};
		if (Object.keys(shippingErrors).length) return fail(400, { shipping, shippingErrors });
		await saveShipping(account.id, shipping);
		return { shippingSaved: true };
	},
	signup: async ({ locals, request, url }) => {
		requireAccount(locals, url);
		const signup = locals.user && (await signupForLogin(locals.user));
		if (!signup) redirect(303, '/settings');
		const input = readSignupForm(await request.formData());
		const { values, errors } = validateSignup(input, { form: 'settings' });
		if (Object.keys(errors).length) return fail(422, { signupInput: input, signupErrors: errors });
		await updateSignup(signup.id, values);
		return { signupSaved: true };
	},
	disconnectSlack: async ({ locals, url }) => {
		const account = requireAccount(locals, url);
		const token = account.slackToken && openToken(account.slackToken);
		if (token) await slack('auth.revoke', {}, token).catch(() => {});
		await db.update(users).set({ slackToken: null, updatedAt: new Date() }).where(eq(users.id, account.id));
	}
};
