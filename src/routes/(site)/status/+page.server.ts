import { error, fail, redirect } from '@sveltejs/kit';
import { signupForLogin, updateSignup } from '#lib/server/signups.ts';
import { readSignupForm, validateSignup } from '#lib/signup-form.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (locals.platform && locals.account) redirect(303, '/settings#signup');
	const signup = locals.user && (await signupForLogin(locals.user));
	return {
		saved: url.searchParams.get('saved') === '1',
		signup: signup && {
			email: signup.email,
			project_link: signup.projectUrl,
			address_line1: signup.addressLine1,
			address_line2: signup.addressLine2,
			city: signup.city,
			state: signup.state,
			postal_code: signup.postalCode,
			country: signup.country,
			stickers: Boolean(signup.addressLine1)
		}
	};
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		if (!locals.user) error(401, 'Log in again to save changes.');
		const signup = await signupForLogin(locals.user);
		if (!signup) redirect(303, '/status');

		const input = readSignupForm(await request.formData());
		const { values, errors } = validateSignup(input, { form: 'status' });
		if (Object.keys(errors).length) return fail(422, { input, errors });

		await updateSignup(signup.id, values);
		redirect(303, '/status?saved=1');
	}
};
