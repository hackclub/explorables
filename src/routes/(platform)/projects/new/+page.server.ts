import { fail, redirect } from '@sveltejs/kit';
import { validateProject } from '#lib/project-form.ts';
import { requireAccount } from '#lib/server/accounts.ts';
import { createProject } from '#lib/server/projects.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	requireAccount(locals, url);
};

export const actions: Actions = {
	default: async ({ request, locals, url }) => {
		const account = requireAccount(locals, url);
		const raw = (await request.formData()).get('title');
		const title = typeof raw === 'string' ? raw.trim() : '';
		const { values, errors } = validateProject(
			{ title, description: '', inspiration: '', play_url: '', source_url: '', tags: '' },
			[]
		);
		if (errors.title) return fail(400, { title, problem: errors.title });

		const project = await createProject(account.id, { ...values, embed: true });
		redirect(303, `/projects/${project.publicId}`);
	}
};
