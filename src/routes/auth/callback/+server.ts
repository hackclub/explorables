import { redirect } from '@sveltejs/kit';
import { finishLogin, type HcaIdentity, LOGIN_COOKIE, parsePendingLogin } from '#lib/server/hca.ts';
import { createSession, deleteSession, SESSION_COOKIE, SESSION_MAX_AGE } from '#lib/server/sessions.ts';
import type { RequestHandler } from './$types';

const failure: (message: string) => never = (message) => redirect(303, `/auth/failure?message=${message}`);

// Hack Club Auth sends the browser back here (a GET, with ?code&state, or ?error when someone cancels). The pending
// login cookie from /auth/hackclub proves this browser started it.
export const GET: RequestHandler = async ({ url, cookies }) => {
	const pending = parsePendingLogin(cookies.get(LOGIN_COOKIE));
	cookies.delete(LOGIN_COOKIE, { path: '/auth' });

	if (url.searchParams.get('error') === 'access_denied') failure('access_denied');
	if (!pending || url.searchParams.get('state') !== pending.state) failure('invalid_state');

	let identity: HcaIdentity;
	try {
		identity = await finishLogin(url, pending);
	} catch (problem) {
		console.error('finishing a Hack Club Auth login failed', problem);
		failure('failed');
	}

	// A fresh session on every login.
	await deleteSession(cookies.get(SESSION_COOKIE));
	cookies.set(SESSION_COOKIE, await createSession(identity), {
		path: '/',
		maxAge: SESSION_MAX_AGE,
		httpOnly: true,
		sameSite: 'lax'
	});
	redirect(303, pending.next);
};
