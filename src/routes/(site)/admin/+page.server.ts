import { error } from '@sveltejs/kit';
import { counts, refTable, requireAdmin } from '#lib/server/admin.ts';
import { airtableConfigured, lastSync, runSync } from '#lib/server/airtable.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const [numbers, refs] = await Promise.all([counts(), refTable()]);
	return { wide: true, airtable: airtableConfigured() ? lastSync() : undefined, numbers, refs: [...refs] };
};

export const actions: Actions = {
	sync: async ({ locals, request }) => {
		requireAdmin(locals);
		if (!airtableConfigured()) error(400, "Airtable isn't set up.");
		await runSync((await request.formData()).has('dry'));
	}
};
