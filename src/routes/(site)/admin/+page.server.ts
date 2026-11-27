import { error } from '@sveltejs/kit';
import { count, desc } from 'drizzle-orm';
import { db } from '#lib/server/db/index.ts';
import { signups } from '#lib/server/db/schema.ts';
import type { PageServerLoad } from './$types';

// Basic admin: the waitlist signups, newest first. Access: Slack IDs in ADMIN_SLACK_IDS (hooks.server.ts).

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
			date: signup.createdAt.toISOString().slice(0, 10),
			firstName: signup.firstName,
			email: signup.email,
			projectUrl: signup.projectUrl,
			projectLabel: `${signup.projectLab}/${signup.projectId.slice(0, 8)}...`,
			stickers: signup.addressLine1 ? signup.country : null,
			ref: signup.ref
		}))
	};
};
