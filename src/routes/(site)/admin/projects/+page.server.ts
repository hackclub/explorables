import { LIMIT, PROJECT_TABS, type ProjectTab, projectList, requireAdmin } from '#lib/server/admin.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	requireAdmin(locals);
	const show = url.searchParams.get('show');
	const tab: ProjectTab = show && Object.hasOwn(PROJECT_TABS, show) ? (show as ProjectTab) : 'review';
	return {
		wide: true,
		tab,
		tabs: Object.entries(PROJECT_TABS).map(([key, { label }]) => ({ key, label })),
		limit: LIMIT,
		projects: [...(await projectList(tab))].map((p) => ({
			...p,
			updated_at: new Date(p.updated_at).toISOString(),
			shipped_at: p.shipped_at && new Date(p.shipped_at).toISOString(),
			authors: p.authors ?? []
		}))
	};
};
