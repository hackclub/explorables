import { redirect } from '@sveltejs/kit';
import { requireAccount } from '#lib/server/accounts.ts';
import { embeddable, invalid, readProjectSubmission } from '#lib/server/project-actions.ts';
import { createProject, saveThumbnail, shipProject, tagSuggestions } from '#lib/server/projects.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	requireAccount(locals, url);
	return { suggestions: await tagSuggestions() };
};

export const actions: Actions = {
	default: async ({ request, locals, url }) => {
		const account = requireAccount(locals, url);
		const { input, values, errors, image, ship } = await readProjectSubmission(request, url);
		if (ship && !image) errors.thumbnail ??= 'Add a thumbnail before you ship.';
		if (Object.keys(errors).length) return invalid(input, errors);

		const project = await createProject(account.id, {
			...values,
			embed: (await embeddable(values.playUrl, url)) ?? true
		});
		if (image) await saveThumbnail(project, image.bytes, image.type);
		if (ship) await shipProject(project.id, url.origin);
		redirect(303, `/projects/${project.publicId}`);
	}
};
