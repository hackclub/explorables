import { and, eq } from 'drizzle-orm';
import { SLACK_BOT_TOKEN } from '$app/env/private';
import { db } from './db/index.ts';
import { channelJoins } from './db/schema.ts';
import { SlackError, slack } from './slack.ts';

/** adds someone to a channel once. never throws, and a failure is tried again next time */
export async function addToChannel(channel: string | undefined, slackId: string | null | undefined) {
	if (!SLACK_BOT_TOKEN || !channel || !slackId) return;
	const id = slackId.toUpperCase();
	try {
		const [joined] = await db
			.select({ channel: channelJoins.channel })
			.from(channelJoins)
			.where(and(eq(channelJoins.channel, channel), eq(channelJoins.slackId, id)));
		if (joined) return;
		await slack('conversations.invite', { channel, users: id }).catch((error) => {
			if (!(error instanceof SlackError && error.code === 'already_in_channel')) throw error;
		});
		await db.insert(channelJoins).values({ channel, slackId: id }).onConflictDoNothing();
	} catch (error) {
		console.error(`adding ${id} to ${channel} failed`, error);
	}
}
