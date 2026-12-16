import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { ARGUS_API_KEY, ARGUS_API_URL } from '$app/env/private';
import { db } from './db/index.ts';
import { users } from './db/schema.ts';

export const argusConfigured = () => Boolean(ARGUS_API_KEY);

/** when a Hack Club Slack account was made, or null if Argus doesn't know */
async function slackCreated(slackId: string) {
	const response = await fetch(`${ARGUS_API_URL}/api/v1/accounts/${encodeURIComponent(slackId)}/created`, {
		headers: { authorization: `Bearer ${ARGUS_API_KEY}` },
		signal: AbortSignal.timeout(10_000)
	});
	if (response.status === 404 || response.status === 400) return null;
	if (!response.ok) throw new Error(`argus answered ${response.status}`);
	const { created_at, precision } = (await response.json()) as { created_at: string; precision: 'exact' | 'month' };
	// a month alone is that month's start
	const at = new Date(precision === 'month' ? `${created_at}-01T00:00:00Z` : created_at);
	return Number.isNaN(at.getTime()) ? null : { at, precision };
}

/** fills in when a person's Slack account was made, if it isn't known yet */
export async function learnSlackCreated(userId: string, slackId: string | null) {
	if (!argusConfigured() || !slackId) return;
	try {
		const created = await slackCreated(slackId);
		if (!created) return;
		await db
			.update(users)
			.set({ slackCreatedAt: created.at, slackCreatedPrecision: created.precision })
			.where(and(eq(users.id, userId), isNull(users.slackCreatedAt)));
	} catch (error) {
		console.error('looking up when a Slack account was made failed', error);
	}
}

/** looks up everyone whose Slack account date isn't known yet, one at a time, returning how many it tried */
export async function fillSlackCreated(limit = 5000) {
	if (!argusConfigured()) return 0;
	const missing = await db
		.select({ id: users.id, slackId: users.slackId })
		.from(users)
		.where(and(isNotNull(users.slackId), isNull(users.slackCreatedAt), sql`not ${users.isTest}`))
		.limit(limit);
	for (const person of missing) await learnSlackCreated(person.id, person.slackId);
	return missing.length;
}
