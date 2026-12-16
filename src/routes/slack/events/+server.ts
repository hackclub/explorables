import { error, json, text } from '@sveltejs/kit';
import { handleMessageEvent, handleReactionEvent } from '#lib/server/comments.ts';
import { verifySlackRequest } from '#lib/server/slack.ts';
import type { RequestHandler } from './$types';

// the Events API request URL
export const POST: RequestHandler = async ({ request }) => {
	const body = await request.text();
	if (!verifySlackRequest(request.headers, body)) error(401, 'Bad signature.');
	const payload = JSON.parse(body);
	if (payload.type === 'url_verification') return json({ challenge: payload.challenge });
	if (payload.type === 'event_callback' && payload.event?.type === 'message') {
		await handleMessageEvent(payload.event);
	} else if (payload.type === 'event_callback' && /^reaction_(added|removed)$/.test(payload.event?.type)) {
		await handleReactionEvent(payload.event);
	}
	return text('ok');
};
