import { fail } from '@sveltejs/kit';
import { ATTRIBUTION_COOKIE, parseAttributionCookie, readAttribution, submittedAttribution } from '#lib/attribution.ts';
import { saveWorkshopSignup } from '#lib/server/workshop-signups.ts';
import { readWorkshopForm, validateWorkshop, WORKSHOP_MAX_LENGTH } from '#lib/workshop-form.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => ({
	attribution: readAttribution(url.searchParams),
	maxLength: WORKSHOP_MAX_LENGTH
});

export const actions: Actions = {
	default: async ({ request, cookies, getClientAddress }) => {
		const form = await request.formData();
		const input = readWorkshopForm(form);
		const errors = validateWorkshop(input);
		if (Object.keys(errors).length) return fail(422, { input, errors });

		await saveWorkshopSignup(input, {
			attribution: submittedAttribution(readAttribution(form), parseAttributionCookie(cookies.get(ATTRIBUTION_COOKIE))),
			ip: getClientAddress(),
			userAgent: request.headers.get('user-agent')
		});
		return { done: true };
	}
};
