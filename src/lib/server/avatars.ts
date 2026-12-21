import { eq, sql } from 'drizzle-orm';
import { SLACK_BOT_TOKEN } from '$app/env/private';
import { db } from './db/index.ts';
import { slackAvatars } from './db/schema.ts';
import { slack } from './slack.ts';

const DAY = 86_400_000;
const looking = new Map<string, Promise<string | null>>();
// ids Slack didn't know, so a junk url can't keep asking
const unknown = new Map<string, number>();

/** a Slack user's profile picture, 512px when there is one, looked up at most daily, or null if it can't be had */
export async function avatarUrl(slackId: string): Promise<string | null> {
	const [row] = await db.select().from(slackAvatars).where(eq(slackAvatars.slackId, slackId));
	if (row && Date.now() - row.updatedAt.getTime() < DAY) return row.url;
	if (!SLACK_BOT_TOKEN || Date.now() - (unknown.get(slackId) ?? 0) < DAY / 24) return row?.url ?? null;
	let lookup = looking.get(slackId);
	if (!lookup) {
		lookup = lookUp(slackId).finally(() => looking.delete(slackId));
		looking.set(slackId, lookup);
	}
	return (await lookup) ?? row?.url ?? null;
}

async function lookUp(slackId: string) {
	try {
		const { user } = await slack<{ user: { profile?: { image_512?: string; image_192?: string; image_72?: string } } }>(
			'users.info',
			{
				user: slackId
			}
		);
		const url = user.profile?.image_512 ?? user.profile?.image_192 ?? user.profile?.image_72;
		if (!url) return null;
		await db
			.insert(slackAvatars)
			.values({ slackId, url })
			.onConflictDoUpdate({ target: slackAvatars.slackId, set: { url, updatedAt: sql`now()` } });
		return url;
	} catch (error) {
		if (unknown.size > 5000) unknown.clear();
		unknown.set(slackId, Date.now());
		console.error('looking up a Slack avatar failed', error);
		return null;
	}
}
