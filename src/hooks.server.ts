import type { Handle } from '@sveltejs/kit/hooks';
import {
	ATTRIBUTION_COOKIE,
	ATTRIBUTION_COOKIE_MAX_AGE,
	hasAttribution,
	readAttribution,
	serializeAttribution
} from '#lib/attribution.ts';
import { findSession, SESSION_COOKIE } from '#lib/server/sessions.ts';
import { dev } from '$app/env';
import { ADMIN_SLACK_IDS, EXTRA_HOSTS } from '$app/env/private';

// Only answer for our own domains: hackclub.com subdomains, the generated *.k.hackclub.dev ones, and any
// EXTRA_HOSTS (a preview). That's also what makes absolute URLs (link previews, the login redirect URI) safe to build
// from the request's host. The health check (/up) answers on any host.
const allowedHost = (host: string) =>
	host.endsWith('.hackclub.com') || host.endsWith('.k.hackclub.dev') || EXTRA_HOSTS.includes(host);

export const handle: Handle = async ({ event, resolve }) => {
	const { url, cookies, request } = event;
	if (!dev && url.pathname !== '/up' && !allowedHost(url.hostname)) {
		return new Response('Blocked host', { status: 403 });
	}

	// Any page visited with ?ref= or ?utm_* remembers them, so a later signup without them still counts.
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

	// Who's logged in (Hack Club Auth). Only touches the database when there's a session cookie.
	event.locals.user = null;
	const token = cookies.get(SESSION_COOKIE);
	if (token) {
		try {
			const session = await findSession(token);
			if (session) {
				const { hcaSub: sub, email, givenName, slackId } = session;
				event.locals.user = { sub, email, givenName, slackId };
			} else {
				cookies.delete(SESSION_COOKIE, { path: '/' });
			}
		} catch (error) {
			// A database hiccup shouldn't log everyone out.
			console.error('session lookup failed', error);
		}
	}
	// Admins: logged in with a Slack ID listed in ADMIN_SLACK_IDS. Matching on Slack ID avoids mismatches between
	// Slack and login emails.
	const slackId = event.locals.user?.slackId?.toUpperCase();
	event.locals.isAdmin = Boolean(slackId && ADMIN_SLACK_IDS.has(slackId));

	const response = await resolve(event);
	if (url.protocol === 'https:') {
		response.headers.set('strict-transport-security', 'max-age=63072000; includeSubDomains');
	}
	return response;
};
