import { fail, redirect } from '@sveltejs/kit';
import { ATTRIBUTION_COOKIE, parseAttributionCookie, readAttribution, submittedAttribution } from '#lib/attribution.ts';
import { createSignup, DuplicateEmail } from '#lib/server/signups.ts';
import { type Errors, MAX_LENGTH, readSignupForm, validateSignup } from '#lib/signup-form.ts';
import type { Actions, PageServerLoad } from './$types';

// The landing page, at / or /stickers (the same page with the stickers star open). ref/utm from the link ride along
// in the email forms' and the stickers form's hidden fields.
export const load: PageServerLoad = ({ url, locals }) => ({
	attribution: readAttribution(url.searchParams),
	email: locals.user?.email ?? null,
	emailMaxLength: MAX_LENGTH.email,
	projectLinkMaxLength: MAX_LENGTH.project_link
});

export const actions: Actions = {
	// Both email boxes (the RSVP and the hackathon trip's "Count me in!") post here, and sign up the same way: a signup
	// with just the email (the same signups as /signup and /stickers; the rest can be added on /status later). Signing
	// up again with the same email counts as done (it's already signed up). Works without JavaScript: the page comes
	// back with the result.
	rsvp: async ({ request, locals, cookies, getClientAddress }) => {
		const form = await request.formData();
		const input = readSignupForm(form);
		// Logged in: the signup always uses the login email, so /status can find it.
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
				userAgent: request.headers.get('user-agent')
			});
		} catch (error) {
			if (!(error instanceof DuplicateEmail)) throw error;
		}
		return { rsvp: { done: true } };
	},

	// Free stickers for an Hour of AI project (the star's form): the email and the project link sign someone up (the
	// same signups as /signup, without a name or the age box). Works without JavaScript: problems come back on the page
	// (the star stays open for them), success redirects (303) to /thanks.
	stickers: async ({ request, locals, cookies, getClientAddress }) => {
		const form = await request.formData();
		const input = readSignupForm(form);
		// Logged in: the signup always uses the login email, so /status can find it.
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
				userAgent: request.headers.get('user-agent')
			});
		} catch (error) {
			// A repeat email is rejected, not updated: the public form isn't verified. Changes go through /status. (One
			// with just an email, from the landing page, is filled in instead: createSignup.)
			if (error instanceof DuplicateEmail)
				return fail(409, { stickers: { input, errors: {} as Errors, duplicate: true } });
			throw error;
		}
		redirect(303, '/thanks');
	}
};
