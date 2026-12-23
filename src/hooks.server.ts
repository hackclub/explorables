import { createHash, timingSafeEqual } from 'node:crypto';
import type { Handle, HandleServerError, ServerInit } from '@sveltejs/kit/hooks';
import {
	ATTRIBUTION_COOKIE,
	ATTRIBUTION_COOKIE_MAX_AGE,
	firstVisitOf,
	nextAttribution,
	parseAttributionCookie,
	readAttribution,
	serializeAttribution
} from '#lib/attribution.ts';
import { findAccount, findAccountBySlackId } from '#lib/server/accounts.ts';
import { noteActive } from '#lib/server/activity.ts';
import { startSync } from '#lib/server/airtable.ts';
import { fillSlackCreated } from '#lib/server/argus.ts';
import { addToChannel } from '#lib/server/channels.ts';
import { authCookies } from '#lib/server/cookies.ts';
import { loginHost } from '#lib/server/hca.ts';
import { allow, bucketOf } from '#lib/server/rate-limit.ts';
import { findSession } from '#lib/server/sessions.ts';
import { commentsConfigured, publicChannels } from '#lib/server/slack.ts';
import { dev } from '$app/env';
import {
	ADMIN_KEY,
	ADMIN_SLACK_IDS,
	EXTRA_HOSTS,
	HACK_CLUB_AUTH_ISSUER,
	PLATFORM,
	R2_PUBLIC_URL,
	RATE_LIMITS,
	SLACK_API_URL,
	SLACK_CHANNEL
} from '$app/env/private';

// only our hosts, since absolute URLs (link previews, the OIDC redirect URI) use the request host
const allowedHost = (host: string) =>
	host.endsWith('.hackclub.com') || host.endsWith('.k.hackclub.dev') || EXTRA_HOSTS.includes(host);

// on every response that doesn't set its own
const SECURITY_HEADERS: Record<string, string> = {
	'x-content-type-options': 'nosniff',
	'referrer-policy': 'strict-origin-when-cross-origin',
	// frame-ancestors in the CSP says the same to browsers that read it
	'x-frame-options': 'DENY',
	'cross-origin-opener-policy': 'same-origin',
	// nothing here uses these, and embedded explorables only get what their iframe's allow attribute grants
	'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=()'
};

const originOf = (address: string | undefined) => (address ? URL.parse(address)?.origin : undefined);
// hosts the CSP in vite.config.ts can't know until the server starts
const RUNTIME_SOURCES: Record<string, (string | undefined)[]> = {
	'img-src': [originOf(R2_PUBLIC_URL)],
	// logging in and connecting Slack post a form here that redirects there
	'form-action': [originOf(HACK_CLUB_AUTH_ISSUER), originOf(SLACK_API_URL)]
};
const withRuntimeSources = (policy: string) =>
	policy
		.split(';')
		.map((directive) => {
			const sources = RUNTIME_SOURCES[directive.trim().split(/\s+/)[0]]?.filter(Boolean) ?? [];
			return [directive.trim(), ...sources].join(' ');
		})
		.join('; ');

// only a project's thumbnail upload needs adapter-node's 21 MB BODY_SIZE_LIMIT (see the Dockerfile)
const BODY_LIMIT = 1024 * 1024;
const BIG_BODY_ROUTES = new Set(['/(platform)/projects/[id=id]']);

const digest = (value: string) => createHash('sha256').update(value).digest();

/** the admin whose ADMIN_KEY the request carries */
async function keyAccount(request: Request) {
	const header = request.headers.get('authorization');
	if (!ADMIN_KEY || !header || !timingSafeEqual(digest(header), digest(`Bearer ${ADMIN_KEY}`))) return null;
	return findAccountBySlackId(ADMIN_KEY.split(':')[0]);
}

export const init: ServerInit = () => {
	startSync();
	// the # autocomplete would otherwise wait seconds for the first list
	if (commentsConfigured()) publicChannels().catch(() => {});
	// fills in Slack account dates nobody has looked up yet; new logins look themselves up
	fillSlackCreated().catch((error) => console.error('filling in Slack account dates failed', error));
};

export const handle: Handle = async ({ event, resolve }) => {
	const { url, cookies, request } = event;
	if (!dev && url.pathname !== '/up' && !allowedHost(url.hostname)) {
		return new Response('Blocked host', { status: 403 });
	}
	if (Number(request.headers.get('content-length')) > BODY_LIMIT && !BIG_BODY_ROUTES.has(event.route.id ?? '')) {
		return new Response('Payload Too Large', { status: 413 });
	}
	const bucket = RATE_LIMITS ? bucketOf(request.method, url) : null;
	if (bucket && !allow(`${bucket.name}:${event.getClientAddress()}`, bucket.limit, bucket.windowMs)) {
		return new Response('Too many requests. Try again later.', { status: 429 });
	}

	// a page load, not an image, a fetch, or a sign-in callback (whose url carries a one-time code)
	const visit =
		request.method === 'GET' &&
		request.headers.get('sec-fetch-dest') !== 'empty' &&
		(request.headers.get('accept') ?? '').includes('text/html') &&
		!/^\/(auth|slack)\//.test(url.pathname);
	if (visit) {
		const saved = cookies.get(ATTRIBUTION_COOKIE);
		const next = nextAttribution(saved ? parseAttributionCookie(saved) : null, readAttribution(url.searchParams), () =>
			firstVisitOf(request.headers.get('referer'), url, loginHost)
		);
		if (next) {
			cookies.set(ATTRIBUTION_COOKIE, serializeAttribution(next), {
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
	const keyed = await keyAccount(request);
	if (keyed?.hcaSub && keyed.email) {
		event.locals.user = {
			sub: keyed.hcaSub,
			email: keyed.email,
			givenName: keyed.firstName,
			slackId: keyed.slackId,
			shipping: null
		};
		event.locals.account = keyed;
	} else if (token) {
		try {
			const session = await findSession(token);
			if (session) {
				const { hcaSub: sub, email, givenName, slackId, shipping } = session;
				event.locals.user = { sub, email, givenName, slackId, shipping };
				event.locals.account = await findAccount(sub);
				// a login, or a retry for a slack account that wasn't ready before
				if (noteActive(sub)) void addToChannel(SLACK_CHANNEL, slackId);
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
	// pages check this in their layout, while form actions and endpoints run without it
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
	for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
		if (!response.headers.has(name)) response.headers.set(name, value);
	}
	const policy = response.headers.get('content-security-policy');
	if (policy) response.headers.set('content-security-policy', withRuntimeSources(policy));
	return response;
};

// only what our code threw unexpectedly, not error() or a 404
export const handleError: HandleServerError = ({ kind, error, event }) => {
	if (kind === 'unknown') console.error(`${event.request.method} ${event.url.pathname} failed`, error);
};
