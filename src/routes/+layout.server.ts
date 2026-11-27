import { hcaConfigured } from '#lib/server/hca.ts';
import type { LayoutServerLoad } from './$types';

// Who's logged in, for the header and login buttons on every page.
export const load: LayoutServerLoad = ({ locals }) => ({
	user: locals.user ? { email: locals.user.email, givenName: locals.user.givenName } : null,
	isAdmin: locals.isAdmin,
	hcaConfigured: hcaConfigured()
});
