import { error, redirect } from '@sveltejs/kit';
import { authCookies } from '#lib/server/cookies.ts';
import { hcaConfigured, LOGIN_COOKIE_MAX_AGE, startLogin } from '#lib/server/hca.ts';
import { safeNextPath } from '#lib/server/paths.ts';
import type { RequestHandler } from './$types';

// post only, since SvelteKit rejects cross-site form posts (so another site can't start a login)
export const POST: RequestHandler = async ({ request, url, cookies }) => {
	if (!hcaConfigured()) error(404, "Logging in isn't set up yet.");
	const form = await request.formData();
	const next = safeNextPath(form.get('origin'), url.origin) ?? '/status';

	const { url: authorizeUrl, pending } = await startLogin(`${url.origin}/auth/callback`, next).catch((problem) => {
		console.error('starting a Hack Club Auth login failed', problem);
		redirect(303, '/auth/failure?message=failed');
	});
	const { login, secure } = authCookies(url);
	cookies.set(login, JSON.stringify(pending), {
		path: '/',
		maxAge: LOGIN_COOKIE_MAX_AGE,
		httpOnly: true,
		secure,
		sameSite: 'lax' // strict would drop it on the top-level redirect back from Hack Club Auth
	});
	redirect(303, authorizeUrl, typeof authorizeUrl === 'string' ? undefined : { external: [authorizeUrl.origin] });
};
