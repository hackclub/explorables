import { error, json } from '@sveltejs/kit';
import { searchChannels, searchEmoji, searchPeople } from '#lib/server/comments.ts';
import { commentsConfigured, slugifyUrls } from '#lib/server/slack.ts';
import { SLACK_COMMENTS_CHANNEL } from '$app/env/private';
import type { RequestHandler } from './$types';

// autocomplete for composers outside a comment thread, like the bio
export const GET: RequestHandler = async ({ locals, url }) => {
	if (!locals.account) error(401, 'Log in first.');
	if (!commentsConfigured() || !SLACK_COMMENTS_CHANNEL) return json([]);
	const query = (url.searchParams.get('q') ?? '').slice(0, 40);
	if (url.searchParams.has('slugs')) {
		const urls = url.searchParams.getAll('slugs').slice(0, 10);
		return json(await slugifyUrls(urls).catch(() => ({})));
	}
	if (url.searchParams.has('emoji')) return json(await searchEmoji(query));
	if (url.searchParams.has('channels')) return json(await searchChannels(query));
	return json(await searchPeople(SLACK_COMMENTS_CHANNEL, query));
};
