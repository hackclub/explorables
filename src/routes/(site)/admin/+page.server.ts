import { error } from '@sveltejs/kit';
import { count, desc } from 'drizzle-orm';
import { db } from '#lib/server/db/index.ts';
import { signups, workshopSignups } from '#lib/server/db/schema.ts';
import type { PageServerLoad } from './$types';

const LIMIT = 500;

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.isAdmin) {
		if (locals.user) error(403, 'Not an admin.', { problem: 'not_admin' });
		error(401, 'Log in to see this.', { problem: 'logged_out' });
	}
	const [rows, [{ total }], teachers, [{ total: teacherTotal }]] = await Promise.all([
		db.select().from(signups).orderBy(desc(signups.createdAt)).limit(LIMIT),
		db.select({ total: count() }).from(signups),
		db.select().from(workshopSignups).orderBy(desc(workshopSignups.createdAt)).limit(LIMIT),
		db.select({ total: count() }).from(workshopSignups)
	]);
	return {
		wide: true,
		total,
		limit: LIMIT,
		rows: rows.map((signup) => ({
			id: signup.id,
			at: signup.createdAt.toISOString(),
			email: signup.email,
			project: signup.projectUrl
				? { url: signup.projectUrl, label: `${signup.projectLab}/${signup.projectId.slice(0, 8)}...` }
				: null,
			stickers: signup.addressLine1 ? signup.country : null,
			ref: signup.ref
		})),
		teacherTotal,
		teachers: teachers.map((teacher) => ({
			id: teacher.id,
			at: teacher.createdAt.toISOString(),
			name: `${teacher.firstName} ${teacher.lastName}`,
			email: teacher.email,
			school: teacher.school,
			role: teacher.role,
			ref: teacher.ref
		}))
	};
};
