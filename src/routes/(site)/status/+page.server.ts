import { error, fail, redirect } from '@sveltejs/kit';
import { signupForLogin, updateSignup } from '#lib/server/signups.ts';
import { readSignupForm, validateSignup, wantsStickers } from '#lib/signup-form.ts';
import type { Actions, PageServerLoad } from './$types';

// /status: log in with Hack Club Auth to see your signup, and edit your name, project and stickers.

const findSignup = (user: App.Locals['user']) => (user ? signupForLogin(user) : null);

export const load: PageServerLoad = async ({ locals, url }) => {
	const signup = await findSignup(locals.user);
	return {
		saved: url.searchParams.get('saved') === '1',
		signup: signup && {
			email: signup.email,
			first_name: signup.firstName,
			project_link: signup.projectUrl,
			project_url: signup.projectUrl,
			address_line1: signup.addressLine1,
			address_line2: signup.addressLine2,
			city: signup.city,
			state: signup.state,
			postal_code: signup.postalCode,
			country: signup.country,
			stickers: wantsStickers(signup)
		}
	};
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		if (!locals.user) error(401, 'Log in again to save changes.');
		const signup = await findSignup(locals.user);
		if (!signup) redirect(303, '/status');

		const input = readSignupForm(await request.formData());
		const { values, errors } = validateSignup(input, { form: 'status' });
		if (Object.keys(errors).length) return fail(422, { input, errors });

		await updateSignup(signup.id, values);
		redirect(303, '/status?saved=1');
	}
};
