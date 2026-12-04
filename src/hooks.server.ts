import type { Handle } from '@sveltejs/kit/hooks';
import {
	ATTRIBUTION_COOKIE,
	ATTRIBUTION_COOKIE_MAX_AGE,
	hasAttribution,
	readAttribution,
	serializeAttribution
} from '#lib/attribution.ts';
import { findAccount } from '#lib/server/accounts.ts';
import { authCookies } from '#lib/server/cookies.ts';
import { findSession } from '#lib/server/sessions.ts';
import { dev } from '$app/env';
import { ADMIN_SLACK_IDS, EXTRA_HOSTS, PLATFORM } from '$app/env/private';

// only our hosts, since absolute URLs (link previews, the OIDC redirect URI) use the request host
const allowedHost = (host: string) =>
	host.endsWith('.hackclub.com') || host.endsWith('.k.hackclub.dev') || EXTRA_HOSTS.includes(host);

export const handle: Handle = async ({ event, resolve }) => {
	const { url, cookies, request } = event;
	if (!dev && url.pathname !== '/up' && !allowedHost(url.hostname)) {
		return new Response('Blocked host', { status: 403 });
	}

	if (request.method === 'GET') {
		const attribution = readAttribution(url.searchParams);
		if (hasAttribution(attribution)) {
			cookies.set(ATTRIBUTION_COOKIE, serializeAttribution(attribution), {
				path: '/',
				maxAge: ATTRIBUTION_COOKIE_MAX_AGE,
				httpOnly: true,
				sameSite: 'lax'
			});
		}
	}

	event.locals.user = null;
	event.locals.account = null;
	const { session: sessionCookie, secure } = authCookies(url);
	const token = cookies.get(sessionCookie);
	if (token) {
		try {
			const session = await findSession(token);
			if (session) {
				const { hcaSub: sub, email, givenName, slackId, shipping } = session;
				event.locals.user = { sub, email, givenName, slackId, shipping };
				event.locals.account = await findAccount(sub);
			} else {
				cookies.delete(sessionCookie, { path: '/', secure });
			}
		} catch (error) {
			// keeps the cookie, so a database error doesn't log anyone out
			console.error('session lookup failed', error);
		}
	}
	const slackId = event.locals.user?.slackId?.toUpperCase();
	event.locals.isAdmin = Boolean(slackId && ADMIN_SLACK_IDS.has(slackId));
	event.locals.platform = PLATFORM || event.locals.isAdmin;
	// pages check this in their layout; form actions and endpoints run without it
	if (!event.locals.platform && event.route.id?.startsWith('/(platform)') && request.method !== 'GET') {
		return new Response('Not Found', { status: 404 });
	}

	// the regular faces, so a reload paints in them instead of flashing the fallback
	const response = await resolve(event, {
		preload: ({ type, path }) =>
			type !== 'font' || /\/(tilt-warp-latin-400|instrument-sans-latin-wght)-normal\./.test(path)
	});
	if (url.protocol === 'https:') {
		response.headers.set('strict-transport-security', 'max-age=63072000; includeSubDomains');
	}
	return response;
};
