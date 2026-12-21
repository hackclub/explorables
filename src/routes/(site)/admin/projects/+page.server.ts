import { UNFLAGGED } from '#lib/flags.ts';
import { LIMIT, PROJECT_TABS, projectList, readProjectFilters, requireAdmin } from '#lib/server/admin.ts';
import { flagsInUse } from '#lib/server/flags.ts';
import { objectUrl } from '#lib/server/storage.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	requireAdmin(locals);
	const filters = readProjectFilters(url.searchParams);
	const [rows, flags] = await Promise.all([projectList(filters), flagsInUse()]);
	return {
		wide: true,
		filters,
		unflagged: UNFLAGGED,
		tabs: Object.entries(PROJECT_TABS).map(([key, { label }]) => ({ key, label })),
		flags: flags.map(({ flag }) => flag),
		limit: LIMIT,
		projects: rows.map((p) => ({
			publicId: p.public_id,
			title: p.title,
			thumbnailUrl: p.thumbnail_key ? objectUrl(p.thumbnail_key) : null,
			authors: p.authors ?? [],
			views: p.views,
			at: new Date(
				(filters.tab === 'drafts' || filters.tab === 'ready' ? null : p.shipped_at) ?? p.updated_at
			).toISOString(),
			hoursSpent: p.hours_spent,
			decision: p.decision,
			tokens: p.tokens,
			flags: p.flags ?? []
		}))
	};
};
