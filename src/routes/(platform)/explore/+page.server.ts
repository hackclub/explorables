import {
	countProjects,
	featuredProjects,
	hasProjects,
	newestProjects,
	popularTags,
	searchProjects,
	topProjects
} from '#lib/server/projects.ts';
import type { PageServerLoad } from './$types';

const PER_PAGE = 24;

export const load: PageServerLoad = async ({ url, locals }) => {
	const firstProject = locals.account ? !(await hasProjects(locals.account.id)) : false;
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const tag = (url.searchParams.get('tag') ?? '').trim().toLowerCase().slice(0, 24);
	const all = url.searchParams.has('all');
	const pageNumber = Math.max(1, Number.parseInt(url.searchParams.get('page') ?? '1', 10) || 1);

	if (q || tag || all) {
		const [results, total, tags] = await Promise.all([
			searchProjects({ q, tag }, PER_PAGE, (pageNumber - 1) * PER_PAGE),
			countProjects({ q, tag }),
			popularTags()
		]);
		return {
			firstProject,
			mode: 'list' as const,
			q,
			tag,
			results,
			total,
			page: pageNumber,
			pages: Math.max(1, Math.ceil(total / PER_PAGE)),
			tags
		};
	}

	const [newest, featured, top, total, tags] = await Promise.all([
		newestProjects(),
		featuredProjects(),
		topProjects(),
		countProjects(),
		popularTags()
	]);
	return { firstProject, mode: 'rows' as const, q, tag, newest, featured, top, total, tags };
};
