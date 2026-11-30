import { redirect } from '@sveltejs/kit';
import { safeNextPath } from '#lib/server/paths.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	const next = safeNextPath(url.searchParams.get('next'), url.origin) ?? '/status';
	if (locals.user) redirect(302, next);
	return { next };
};
