import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import {
	BIO_MAX,
	LOCATION_MAX,
	requireAccount,
	saveShipping,
	updateProfile,
	usernameProblem
} from '#lib/server/accounts.ts';
import { db } from '#lib/server/db/index.ts';
import { users } from '#lib/server/db/schema.ts';
import { shippingOf } from '#lib/server/prizes.ts';
import { projectsBy } from '#lib/server/projects.ts';
import { signupForLogin, updateSignup } from '#lib/server/signups.ts';
import { connectConfigured, openToken, slack } from '#lib/server/slack.ts';
import { readShipping, readSignupForm, SHIPPING_FIELDS, validateShipping, validateSignup } from '#lib/signup-form.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const account = requireAccount(locals, url);
	return {
		username: account.username,
		bio: account.bio,
		location: account.location,
		featuredProjectId: account.featuredProjectId,
		projects: (await projectsBy(account.id, { drafts: false })).map(({ id, title }) => ({ id, title })),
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
	profile: async ({ locals, request, url }) => {
		const account = requireAccount(locals, url);
		const form = await request.formData();
		const username = String(form.get('username') ?? '').trim();
		const bio = String(form.get('bio') ?? '')
			.trim()
			.replace(/\r\n/g, '\n');
		const location = String(form.get('location') ?? '').trim();
		const shipping = readShipping(form);
		const shippingErrors = SHIPPING_FIELDS.some((field) => shipping[field]) ? validateShipping(shipping) : {};
		const featured = Number(form.get('featured_project_id'));
		const mine = await projectsBy(account.id, { drafts: false });
		const featuredProjectId = mine.some((p) => p.id === featured) ? featured : null;

		const problems: { username?: string; bio?: string; location?: string } = {};
		const usernameIssue = await usernameProblem(username, account.id);
		if (usernameIssue) problems.username = usernameIssue;
		if (bio.length > BIO_MAX) problems.bio = `Too long (max ${BIO_MAX} characters).`;
		if (location.length > LOCATION_MAX) problems.location = `Too long (max ${LOCATION_MAX} characters).`;
		if (Object.keys(problems).length || Object.keys(shippingErrors).length) {
			return fail(400, { username, bio, location, problems, shipping, shippingErrors });
		}

		await updateProfile(account.id, { username, bio, location, featuredProjectId });
		await saveShipping(account.id, shipping);
		redirect(303, `/users/${username}`);
	},
	signup: async ({ locals, request, url }) => {
		requireAccount(locals, url);
		const signup = locals.user && (await signupForLogin(locals.user));
		if (!signup) redirect(303, '/settings');
		const input = readSignupForm(await request.formData());
		const { values, errors } = validateSignup(input, { form: 'status' });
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
