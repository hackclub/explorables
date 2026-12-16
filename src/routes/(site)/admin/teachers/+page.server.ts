import { count, desc } from 'drizzle-orm';
import { LIMIT, requireAdmin } from '#lib/server/admin.ts';
import { db } from '#lib/server/db/index.ts';
import { workshopSignups } from '#lib/server/db/schema.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const [teachers, [{ total }]] = await Promise.all([
		db.select().from(workshopSignups).orderBy(desc(workshopSignups.createdAt)).limit(LIMIT),
		db.select({ total: count() }).from(workshopSignups)
	]);
	return {
		wide: true,
		total,
		limit: LIMIT,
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
