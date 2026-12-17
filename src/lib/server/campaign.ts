import { type AnyColumn, type SQL, sql } from 'drizzle-orm';
import type { Attribution } from '#lib/attribution.ts';

export const campaignOf = (a: Attribution) => ({
	ref: a.ref,
	utmSource: a.utm_source,
	utmMedium: a.utm_medium,
	utmCampaign: a.utm_campaign,
	utmTerm: a.utm_term,
	utmContent: a.utm_content
});

/** sets every campaign column from next only when all are null, so a row never mixes two links */
export function fillCampaign<K extends string>(
	current: Record<K, AnyColumn>,
	next: Record<K, string | null | undefined>
) {
	const columns = Object.entries(current) as [K, AnyColumn][];
	const empty = sql.join(
		columns.map(([, column]) => sql`${column} is null`),
		sql` and `
	);
	return Object.fromEntries(
		columns.map(([key, column]) => [key, sql`case when ${empty} then ${next[key] ?? null}::text else ${column} end`])
	) as Record<K, SQL>;
}
