import { redirect } from '@sveltejs/kit';
import { randomProjectId } from '#lib/server/projects.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	const id = await randomProjectId();
	redirect(303, id ? `/projects/${id}` : '/explore');
};
