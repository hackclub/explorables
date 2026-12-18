import { error, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { requireAccount } from '#lib/server/accounts.ts';
import { addToChannel } from '#lib/server/channels.ts';
import { db } from '#lib/server/db/index.ts';
import { users } from '#lib/server/db/schema.ts';
import { safeNextPath } from '#lib/server/paths.ts';
import { finishSlackConnect, SLACK_CONNECT_COOKIE, sealToken, slackTeamId } from '#lib/server/slack.ts';
import { SLACK_COMMENTS_CHANNEL } from '$app/env/private';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, locals, cookies }) => {
	const account = requireAccount(locals, url);
	const raw = cookies.get(SLACK_CONNECT_COOKIE);
	cookies.delete(SLACK_CONNECT_COOKIE, { path: '/slack', secure: url.protocol === 'https:' });
	let pending: { state?: unknown; next?: unknown } = {};
	try {
		pending = JSON.parse(raw ?? '{}');
	} catch {}
	const next = safeNextPath(pending.next, url.origin) ?? '/settings';
	if (url.searchParams.get('error')) redirect(303, next);
	const code = url.searchParams.get('code');
	if (!code || !pending.state || url.searchParams.get('state') !== pending.state)
		error(400, 'That expired. Try again.');

	const connected = await finishSlackConnect(code, `${url.origin}/slack/callback`).catch((problem) => {
		console.error('connecting Slack failed', problem);
		error(502, "Couldn't connect Slack. Try again.");
	});
	if (connected.teamId !== (await slackTeamId())) error(400, "That's not the Hack Club Slack.");
	if (account.slackId && account.slackId.toUpperCase() !== connected.slackId) {
		error(400, "That's not the Slack account on your Hack Club login.");
	}
	await db
		.update(users)
		.set({ slackId: connected.slackId, slackToken: sealToken(connected.token), updatedAt: new Date() })
		.where(eq(users.id, account.id));
	await addToChannel(SLACK_COMMENTS_CHANNEL, connected.slackId);
	redirect(303, next);
};
