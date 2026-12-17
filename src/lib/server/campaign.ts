import { type AnyColumn, type SQL, sql } from 'drizzle-orm';

/** a link's ref and utm stay together: a row takes them only when it has none, so two links never mix */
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
