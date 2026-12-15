import { and, eq, sql } from 'drizzle-orm';
import { db } from './db/index.ts';
import { projectViews } from './db/schema.ts';
import { encryptIp, ipKey } from './ip.ts';

/**
 * a project's view count, for a query that calls the project `p`: each network (an IPv4 address or IPv6 /64) once.
 * Views from before addresses were kept count once per visitor cookie, as they did then.
 */
export const VIEW_COUNT = sql`(
	select count(distinct coalesce('ip:' || v.ip_key, 'visitor:' || v.visitor_id))::int
	from project_views v where v.project_id = p.id
)`;

/** logged-in viewers, each account once; not shown publicly, since only these can't be made up */
export async function verifiedViewCount(projectId: number): Promise<number> {
	const [row] = await db.execute<{ n: number }>(
		sql`select count(distinct user_id)::int as n from project_views where project_id = ${projectId}`
	);
	return row.n;
}

/** a view to add seconds to; it counts toward the project's views only if its network hasn't viewed it before */
export async function startView(
	projectId: number,
	visitorId: string,
	userId: string | null,
	address: string
): Promise<string> {
	const [view] = await db
		.insert(projectViews)
		.values({ projectId, visitorId, userId, ipKey: ipKey(address), ip: encryptIp(address) })
		.returning({ id: projectViews.id });
	return view.id;
}

// a beat covers at most 30 seconds, so a tab left open can't add more than it was watched
export async function addViewSeconds(viewId: string, visitorId: string, seconds: number) {
	const clamped = Math.max(0, Math.min(30, Math.round(seconds)));
	await db
		.update(projectViews)
		.set({ seconds: sql`${projectViews.seconds} + ${clamped}`, updatedAt: new Date() })
		.where(and(eq(projectViews.id, viewId), eq(projectViews.visitorId, visitorId)));
}
