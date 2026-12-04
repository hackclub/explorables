import { hcaConfigured } from '#lib/server/hca.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => ({
	user: locals.user ? { email: locals.user.email } : null,
	isAdmin: locals.isAdmin,
	platform: locals.platform,
	me: locals.platform && locals.account ? { username: locals.account.username, slackId: locals.account.slackId } : null,
	hcaConfigured: hcaConfigured()
});
