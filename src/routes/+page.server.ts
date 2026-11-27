import { readAttribution } from '#lib/attribution.ts';
import { MAX_LENGTH } from '#lib/signup-form.ts';
import type { PageServerLoad } from './$types';

// The landing page. ref/utm from the link ride along in the RSVP form's hidden fields.
export const load: PageServerLoad = ({ url, locals }) => ({
	attribution: readAttribution(url.searchParams),
	email: locals.user?.email ?? null,
	emailMaxLength: MAX_LENGTH.email
});
