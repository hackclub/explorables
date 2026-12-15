import { error } from '@sveltejs/kit';
import { count, desc, isNotNull } from 'drizzle-orm';
import { airtableConfigured, lastSync, runSync } from '#lib/server/airtable.ts';
import { db } from '#lib/server/db/index.ts';
import { users, workshopSignups } from '#lib/server/db/schema.ts';
import { rsvpOf, setExcludedFromStats } from '#lib/server/signups.ts';
import type { Actions, PageServerLoad } from './$types';

const LIMIT = 500;

const requireAdmin = (locals: App.Locals) => {
	if (!locals.isAdmin) {
		if (locals.user) error(403, 'Not an admin.', { problem: 'not_admin' });
		error(401, 'Log in to see this.', { problem: 'logged_out' });
	}
};

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const [rows, [{ total }], teachers, [{ total: teacherTotal }]] = await Promise.all([
		db.select().from(users).where(isNotNull(users.rsvpAt)).orderBy(desc(users.rsvpAt)).limit(LIMIT),
		db.select({ total: count() }).from(users).where(isNotNull(users.rsvpAt)),
		db.select().from(workshopSignups).orderBy(desc(workshopSignups.createdAt)).limit(LIMIT),
		db.select({ total: count() }).from(workshopSignups)
	]);
	return {
		wide: true,
		airtable: airtableConfigured() ? lastSync() : undefined,
		total,
		limit: LIMIT,
		rows: rows.map(rsvpOf).map((signup) => ({
			id: signup.id,
			at: signup.createdAt.toISOString(),
			email: signup.email,
			project: signup.projectUrl
				? { url: signup.projectUrl, label: `${signup.projectLab}/${signup.projectId.slice(0, 8)}...` }
				: null,
			stickers: signup.addressLine1 ? signup.country : null,
			ref: signup.ref,
			excluded: signup.excludedFromStats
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

export const actions: Actions = {
	sync: async ({ locals, request }) => {
		requireAdmin(locals);
		if (!airtableConfigured()) error(400, "Airtable isn't set up.");
		await runSync((await request.formData()).has('dry'));
	},
	exclude: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = form.get('id');
		if (typeof id !== 'string') error(400, 'Missing signup id.');
		await setExcludedFromStats(id, form.get('excluded') === 'on');
	}
};
