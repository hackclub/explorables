import { redirect } from '@sveltejs/kit';
import { ATTRIBUTION_COOKIE, parseAttributionCookie } from '#lib/attribution.ts';
import { recordLogin } from '#lib/server/accounts.ts';
import { authCookies } from '#lib/server/cookies.ts';
import { finishLogin, parsePendingLogin } from '#lib/server/hca.ts';
import { safeNextPath } from '#lib/server/paths.ts';
import { createSession, deleteSession, SESSION_MAX_AGE } from '#lib/server/sessions.ts';
import { signupForLogin } from '#lib/server/signups.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, cookies }) => {
	const { session, login, secure } = authCookies(url);
	const pending = parsePendingLogin(cookies.get(login));
	cookies.delete(login, { path: '/', secure });

	if (url.searchParams.get('error') === 'access_denied') redirect(303, '/auth/failure?message=access_denied');
	if (!pending || url.searchParams.get('state') !== pending.state) redirect(303, '/auth/failure?message=invalid_state');

	const identity = await finishLogin(url, pending).catch((problem) => {
		console.error('finishing a Hack Club Auth login failed', problem);
		redirect(303, '/auth/failure?message=failed');
	});

	const user = await recordLogin(identity, parseAttributionCookie(cookies.get(ATTRIBUTION_COOKIE)));
	// a fresh session on every login, against session fixation
	await signupForLogin(identity).catch((error) => console.error('linking an RSVP failed', error));
	await deleteSession(cookies.get(session));
	cookies.set(session, await createSession(identity), {
		path: '/',
		maxAge: SESSION_MAX_AGE,
		httpOnly: true,
		secure,
		sameSite: 'lax'
	});
	const next = safeNextPath(pending.next, url.origin);
	// /status is for checking a signup, which needs no account
	if (next !== '/status' && !user.welcomedAt)
		redirect(303, next ? `/welcome?next=${encodeURIComponent(next)}` : '/welcome');
	redirect(303, next ?? '/status');
};
