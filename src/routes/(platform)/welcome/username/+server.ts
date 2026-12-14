import { error, json } from '@sveltejs/kit';
import { freeUsername, usernameProblem } from '#lib/server/accounts.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) => {
	if (!locals.user) error(401);
	const name = url.searchParams.get('name') ?? '';
	const problem = await usernameProblem(name);
	return json({ problem, suggestion: problem ? await freeUsername(name) : null });
};
