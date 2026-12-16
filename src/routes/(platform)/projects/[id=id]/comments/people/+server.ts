import { error, json } from '@sveltejs/kit';
import { and, eq, isNotNull } from 'drizzle-orm';
import { searchChannels, searchEmoji, searchPeople } from '#lib/server/comments.ts';
import { db } from '#lib/server/db/index.ts';
import { projects } from '#lib/server/db/schema.ts';
import { slugifyUrls } from '#lib/server/slack.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, locals, url }) => {
	if (!locals.platform) error(404, 'No explorable here.');
	if (!locals.account?.slackToken) error(401, 'Connect Slack first.');
	const [project] = await db
		.select({ channel: projects.slackChannel })
		.from(projects)
		.where(and(eq(projects.publicId, params.id), isNotNull(projects.approvedAt), isNotNull(projects.slackChannel)));
	if (!project?.channel) error(404, 'No comments here.');
	const query = (url.searchParams.get('q') ?? '').slice(0, 40);
	if (url.searchParams.has('slugs')) {
		const urls = url.searchParams.getAll('slugs').slice(0, 10);
		return json(await slugifyUrls(urls).catch(() => ({})));
	}
	if (url.searchParams.has('emoji')) return json(await searchEmoji(query));
	if (url.searchParams.has('channels')) return json(await searchChannels(query));
	return json(await searchPeople(project.channel, query));
};
