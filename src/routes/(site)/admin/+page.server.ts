import { error } from '@sveltejs/kit';
import { count, desc } from 'drizzle-orm';
import { db } from '#lib/server/db/index.ts';
import { signups } from '#lib/server/db/schema.ts';
import type { PageServerLoad } from './$types';

// Basic admin: the signups, newest first. Access: Slack IDs in ADMIN_SLACK_IDS (hooks.server.ts).

const LIMIT = 500;

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.isAdmin) {
		if (locals.user) error(403, 'Not an admin.', { problem: 'not_admin' });
		error(401, 'Log in to see this.', { problem: 'logged_out' });
	}
	const [rows, [{ total }]] = await Promise.all([
		db.select().from(signups).orderBy(desc(signups.createdAt)).limit(LIMIT),
		db.select({ total: count() }).from(signups)
	]);
	return {
		wide: true,
		total,
		limit: LIMIT,
		rows: rows.map((signup) => ({
			id: signup.id,
			at: signup.createdAt.toISOString(),
			email: signup.email,
			// (RSVPs have no project: just the email.)
			project: signup.projectUrl
				? { url: signup.projectUrl, label: `${signup.projectLab}/${signup.projectId.slice(0, 8)}...` }
				: null,
			stickers: signup.addressLine1 ? signup.country : null,
			ref: signup.ref
		}))
	};
};
