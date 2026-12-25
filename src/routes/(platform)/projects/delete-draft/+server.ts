import { error, redirect } from '@sveltejs/kit';
import { requireAccount } from '#lib/server/accounts.ts';
import { deleteDraft } from '#lib/server/projects.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, request, url }) => {
	if (!locals.platform) error(404, 'Not Found');

	const account = requireAccount(locals, url);
	const form = await request.formData();
	const publicId = form.get('publicId');

	if (typeof publicId !== 'string' || !publicId) {
		error(400, 'Missing project.');
	}

	if (!(await deleteDraft(publicId, account.id))) {
		error(403, 'This draft cannot be deleted.');
	}

	redirect(303, '/projects');
};
