import { randomBytes } from 'node:crypto';
import { error, redirect } from '@sveltejs/kit';
import { requireAccount } from '#lib/server/accounts.ts';
import { safeNextPath } from '#lib/server/paths.ts';
import { connectConfigured, SLACK_CONNECT_COOKIE, slackAuthorizeUrl } from '#lib/server/slack.ts';
import type { RequestHandler } from './$types';

// post only, so another site can't start connecting someone's account
export const POST: RequestHandler = async ({ request, url, locals, cookies }) => {
	requireAccount(locals, url);
	if (!connectConfigured()) error(404, "Slack isn't set up yet.");
	const next = safeNextPath((await request.formData()).get('next'), url.origin) ?? '/settings';
	const state = randomBytes(16).toString('base64url');
	const authorize = await slackAuthorizeUrl(`${url.origin}/slack/callback`, state);
	cookies.set(SLACK_CONNECT_COOKIE, JSON.stringify({ state, next }), {
		path: '/slack',
		maxAge: 600,
		httpOnly: true,
		secure: url.protocol === 'https:',
		sameSite: 'lax'
	});
	redirect(303, authorize, { external: [authorize.origin] });
};
