import { requireAccount } from '#lib/server/accounts.ts';
import { projectsBy } from '#lib/server/projects.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const account = requireAccount(locals, url);
	return { projects: await projectsBy(account.id, { drafts: true }) };
};
