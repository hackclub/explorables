import { error, redirect } from '@sveltejs/kit';
import { hcaConfigured, LOGIN_COOKIE, LOGIN_COOKIE_MAX_AGE, startLogin } from '#lib/server/hca.ts';
import { safeNextPath } from '#lib/server/paths.ts';
import type { RequestHandler } from './$types';

// Starting a login: the "Log in with Hack Club" button POSTs here (with `origin`, where to come back to), and the
// browser goes on to Hack Club Auth. POST only: SvelteKit rejects form posts from other sites, so another site can't
// start a login in your browser. Hack Club Auth sends the browser back to /auth/callback.
export const POST: RequestHandler = async ({ request, url, cookies }) => {
	if (!hcaConfigured()) error(404, "Logging in isn't set up yet.");
	const form = await request.formData();
	const next = safeNextPath(form.get('origin'), url.origin) ?? '/status';

	let authorizeUrl: URL;
	try {
		const { url: target, pending } = await startLogin(`${url.origin}/auth/callback`, next);
		cookies.set(LOGIN_COOKIE, JSON.stringify(pending), {
			path: '/auth',
			maxAge: LOGIN_COOKIE_MAX_AGE,
			httpOnly: true,
			sameSite: 'lax' // sent on the top-level redirect back from Hack Club Auth
		});
		authorizeUrl = target;
	} catch (problem) {
		console.error('starting a Hack Club Auth login failed', problem);
		redirect(303, '/auth/failure?message=failed');
	}
	redirect(303, authorizeUrl, { external: [new URL(authorizeUrl).origin] });
};
