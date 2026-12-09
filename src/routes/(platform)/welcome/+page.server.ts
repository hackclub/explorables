import { fail, redirect } from '@sveltejs/kit';
import { ATTRIBUTION_COOKIE, parseAttributionCookie } from '#lib/attribution.ts';
import { createAccount, usernameProblem } from '#lib/server/accounts.ts';
import { safeNextPath } from '#lib/server/paths.ts';
import { signupForLogin } from '#lib/server/signups.ts';
import type { Actions, PageServerLoad } from './$types';

const nextPath = (url: URL) => safeNextPath(url.searchParams.get('next'), url.origin) ?? '/explore';

export const load: PageServerLoad = ({ locals, url }) => {
	if (!locals.user) redirect(303, `/login?next=${encodeURIComponent(url.pathname + url.search)}`);
	if (locals.account) redirect(303, nextPath(url));
	const suggestion = (locals.user.givenName ?? '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20);
	return { suggestion: suggestion.length >= 3 ? suggestion : '' };
};

export const actions: Actions = {
	default: async ({ locals, request, url, cookies }) => {
		if (!locals.user) redirect(303, '/login');
		const username = String((await request.formData()).get('username') ?? '').trim();
		const problem = await usernameProblem(username);
		if (problem) return fail(400, { username, problem });
		const attribution = parseAttributionCookie(cookies.get(ATTRIBUTION_COOKIE));
		const account = await createAccount(locals.user, username, attribution).catch(() => null);
		if (!account) return fail(400, { username, problem: 'That username is taken.' });
		// links an RSVP made with this email, so stats count the person once
		await signupForLogin(locals.user).catch((error) => console.error('linking an RSVP failed', error));
		redirect(303, nextPath(url));
	}
};
