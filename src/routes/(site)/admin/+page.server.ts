import { counts, requireAdmin, sourceRows } from '#lib/server/admin.ts';
import { airtableConfigured, lastSync } from '#lib/server/airtable.ts';
import { sourceTree } from '#lib/sources.ts';
import type { PageServerLoad } from './$types';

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
