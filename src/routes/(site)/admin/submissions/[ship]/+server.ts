import { error, redirect } from '@sveltejs/kit';
import { requireAdmin } from '#lib/server/admin.ts';
import { findSubmission } from '#lib/server/airtable.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	requireAdmin(locals);
	const ship = Number(params.ship);
	const submission = Number.isInteger(ship) ? await findSubmission(ship) : null;
	if (!submission) error(404, 'Not in Airtable yet.');
	redirect(302, submission.url, { external: ['https://airtable.com'] });
};
