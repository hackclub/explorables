import { error } from '@sveltejs/kit';
import { counts, requireAdmin, sourceRows } from '#lib/server/admin.ts';
import { airtableConfigured, lastSync, runSync } from '#lib/server/airtable.ts';
import { sourceTree } from '#lib/sources.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const [numbers, sources] = await Promise.all([counts(), sourceRows()]);
	return {
		wide: true,
		airtable: airtableConfigured() ? lastSync() : undefined,
		numbers,
		sources: sourceTree([...sources])
	};
};

export const actions: Actions = {
	sync: async ({ locals, request }) => {
		requireAdmin(locals);
		if (!airtableConfigured()) error(400, "Airtable isn't set up.");
		await runSync((await request.formData()).has('dry'));
	}
};
