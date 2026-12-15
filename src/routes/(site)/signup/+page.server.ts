import { fail, redirect } from '@sveltejs/kit';
import { ATTRIBUTION_COOKIE, parseAttributionCookie, readAttribution, submittedAttribution } from '#lib/attribution.ts';
import { createSignup, DuplicateEmail } from '#lib/server/signups.ts';
import { MAX_LENGTH, readSignupForm, validateSignup, wantsStickers } from '#lib/signup-form.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => ({
	email: locals.user?.email ?? (url.searchParams.get('email') ?? '').trim().slice(0, MAX_LENGTH.email),
	// hidden fields carry ref and utm when cookies are blocked
	attribution: readAttribution(url.searchParams)
});

export const actions: Actions = {
	default: async ({ request, locals, cookies, getClientAddress }) => {
		const form = await request.formData();
		const input = readSignupForm(form);
		// /status finds a signup by the login email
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
				userAgent: request.headers.get('user-agent'),
				sub: locals.user?.sub
			});
		} catch (error) {
			if (error instanceof DuplicateEmail) {
				return fail(409, { input, errors: {}, attribution, duplicate: true });
			}
			throw error;
		}
		redirect(303, wantsStickers(values) ? '/thanks?stickers=1' : '/thanks');
	}
};
