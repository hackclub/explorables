import { fail, redirect } from '@sveltejs/kit';
import { ATTRIBUTION_COOKIE, parseAttributionCookie, readAttribution, submittedAttribution } from '#lib/attribution.ts';
import { createSignup, DuplicateEmail } from '#lib/server/signups.ts';
import { MAX_LENGTH, readSignupForm, validateSignup, wantsStickers } from '#lib/signup-form.ts';
import type { Actions, PageServerLoad } from './$types';

// Signing up (for stickers, with the project link). The landing page (/) asks for an email, which a plain GET carries here for the rest.
// Works without JavaScript: errors re-render the form, success redirects (303) to /thanks.

export const load: PageServerLoad = ({ locals, url }) => ({
	email: locals.user?.email ?? (url.searchParams.get('email') ?? '').trim().slice(0, MAX_LENGTH.email),
	// ref/utm from the URL ride along in hidden fields (works with cookies blocked); the cookie is the fallback.
	attribution: readAttribution(url.searchParams)
});

export const actions: Actions = {
	default: async ({ request, locals, cookies, getClientAddress }) => {
		const form = await request.formData();
		const input = readSignupForm(form);
		// Logged in: the signup always uses the login email, so /status can find it (and the login's first name, as the
		// form no longer asks for one).
		if (locals.user) {
			input.email = locals.user.email;
			input.first_name = locals.user.givenName;
		}
		const attribution = readAttribution(form);

		const { values, errors } = validateSignup(input, { form: 'signup' });
		if (Object.keys(errors).length) return fail(422, { input, errors, attribution });

		try {
			await createSignup(values, {
				attribution: submittedAttribution(attribution, parseAttributionCookie(cookies.get(ATTRIBUTION_COOKIE))),
				ip: getClientAddress(),
				userAgent: request.headers.get('user-agent')
			});
		} catch (error) {
			// A repeat email is rejected, not updated: the public form isn't verified. Changes go through /status. (One
			// with just an email, from the landing page, is filled in instead: createSignup.)
			if (error instanceof DuplicateEmail) {
				return fail(409, { input, errors: {}, attribution, duplicate: true });
			}
			throw error;
		}
		// Only a non-identifying flag goes in the URL; nothing about the signup is echoed back.
		redirect(303, wantsStickers(values) ? '/thanks?stickers=1' : '/thanks');
	}
};
