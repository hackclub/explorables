import { redirect } from '@sveltejs/kit';
import { requireAccount } from '#lib/server/accounts.ts';
import { embeddable, invalid, loadOwnProject, readProjectSubmission } from '#lib/server/project-actions.ts';
import { saveThumbnail, shipProject, tagSuggestions, updateProject } from '#lib/server/projects.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, params }) => {
	const account = requireAccount(locals, url);
	const project = await loadOwnProject(params.id, account, locals.isAdmin);
	return {
		project: {
			publicId: project.publicId,
			title: project.title,
			shipped: Boolean(project.shippedAt),
			thumbnailUrl: project.thumbnailUrl
		},
		suggestions: await tagSuggestions(),
		values: {
			title: project.title,
			description: project.description,
			play_url: project.playUrl,
			source_url: project.sourceUrl,
			tags: project.tags.join(', ')
		}
	};
};

export const actions: Actions = {
	default: async ({ request, locals, url, params }) => {
		const account = requireAccount(locals, url);
		const project = await loadOwnProject(params.id, account, locals.isAdmin);
		const { input, values, errors, image, ship } = await readProjectSubmission(request, url);
		if (ship && !image && !project.thumbnailUrl) errors.thumbnail ??= 'Add a thumbnail before you ship.';
		if (Object.keys(errors).length) return invalid(input, errors);

		await updateProject(project.id, { ...values, embed: (await embeddable(values.playUrl, url)) ?? project.embed });
		if (image) await saveThumbnail(project, image.bytes, image.type);
		if (ship) await shipProject(project.id, url.origin);
		redirect(303, `/projects/${project.publicId}`);
	}
};
