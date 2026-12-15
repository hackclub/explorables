import { fail, redirect } from '@sveltejs/kit';
import { ATTRIBUTION_COOKIE, parseAttributionCookie, readAttribution, submittedAttribution } from '#lib/attribution.ts';
import { examplePages } from '#lib/server/projects.ts';
import { createSignup, DuplicateEmail } from '#lib/server/signups.ts';
import { type Errors, MAX_LENGTH, readSignupForm, validateSignup } from '#lib/signup-form.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, locals }) => {
	if (url.pathname === '/' && locals.platform && locals.account) redirect(303, '/explore');
	return {
		// the cards fall back to the original sites, so a database hiccup can't break the landing
		examplePages: locals.platform
			? await examplePages().catch((error) => {
					console.error('loading example pages failed', error);
					return {};
				})
			: {},
		attribution: readAttribution(url.searchParams),
		email: locals.user?.email ?? null,
		emailMaxLength: MAX_LENGTH.email,
		projectLinkMaxLength: MAX_LENGTH.project_link
	};
};

export const actions: Actions = {
	rsvp: async ({ request, locals, cookies, getClientAddress }) => {
		const form = await request.formData();
		const input = readSignupForm(form);
		if (locals.user) input.email = locals.user.email;

		const { values, errors } = validateSignup(input, { form: 'rsvp' });
		if (errors.email) return fail(422, { rsvp: { error: errors.email } });

		try {
			await createSignup(values, {
				attribution: submittedAttribution(
					readAttribution(form),
					parseAttributionCookie(cookies.get(ATTRIBUTION_COOKIE))
				),
				ip: getClientAddress(),
				userAgent: request.headers.get('user-agent'),
				sub: locals.user?.sub
			});
		} catch (error) {
			if (!(error instanceof DuplicateEmail)) throw error;
		}
		return { rsvp: { done: true } };
	},

	stickers: async ({ request, locals, cookies, getClientAddress }) => {
		const form = await request.formData();
		const input = readSignupForm(form);
		if (locals.user) input.email = locals.user.email;

		const { values, errors } = validateSignup(input, { form: 'stickers' });
		if (Object.keys(errors).length) return fail(422, { stickers: { input, errors, duplicate: false } });

		try {
			await createSignup(values, {
				attribution: submittedAttribution(
					readAttribution(form),
					parseAttributionCookie(cookies.get(ATTRIBUTION_COOKIE))
				),
				ip: getClientAddress(),
				userAgent: request.headers.get('user-agent'),
				sub: locals.user?.sub
			});
		} catch (error) {
			// rejected, not updated, since this form is unverified
			if (error instanceof DuplicateEmail)
				return fail(409, { stickers: { input, errors: {} as Errors, duplicate: true } });
			throw error;
		}
		redirect(303, '/thanks');
	}
};
