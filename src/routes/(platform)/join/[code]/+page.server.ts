import { error, redirect } from '@sveltejs/kit';
import { requireAccount } from '#lib/server/accounts.ts';
import { invitation, joinTeam, TEAM_MAX } from '#lib/server/teams.ts';
import type { Actions, PageServerLoad } from './$types';

const GONE = 'This invite link no longer works.';

export const load: PageServerLoad = async ({ params, locals, url }) => {
	const account = requireAccount(locals, url);
	const project = await invitation(params.code);
	if (!project) error(404, GONE);
	if (project.members.some((member) => member.id === account.id)) redirect(303, `/projects/${project.publicId}`);
	return {
		project: { publicId: project.publicId, title: project.title, members: project.members },
		problem: project.shipped ? 'It already shipped.' : project.members.length >= TEAM_MAX ? 'The team is full.' : null
	};
};

export const actions: Actions = {
	default: async ({ params, locals, url }) => {
		const account = requireAccount(locals, url);
		const result = await joinTeam(params.code, account.id);
		if (result === 'missing') error(404, GONE);
		if (result === 'joined' || result === 'member') {
			const project = await invitation(params.code);
			redirect(303, `/projects/${project?.publicId}`);
		}
		// full or shipped since the page loaded (the reload says which)
		redirect(303, url.pathname);
	}
};
