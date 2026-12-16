import { error } from '@sveltejs/kit';
import {
	LIMIT,
	logOutEverywhere,
	PEOPLE_FILTERS,
	type PeopleFilter,
	peopleList,
	requireAdmin,
	setPioneer,
	setRef,
	setTest
} from '#lib/server/admin.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	requireAdmin(locals);
	const show = url.searchParams.get('show');
	const filter: PeopleFilter = show && Object.hasOwn(PEOPLE_FILTERS, show) ? (show as PeopleFilter) : 'all';
	const query = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	return {
		wide: true,
		filter,
		query,
		filters: Object.entries(PEOPLE_FILTERS).map(([key, { label }]) => ({ key, label })),
		limit: LIMIT,
		people: [...(await peopleList(filter, query))].map((person) => ({
			id: person.id,
			email: person.email,
			name: [person.first_name, person.last_name].filter(Boolean).join(' '),
			username: person.username,
			slackId: person.slack_id,
			ref: person.ref,
			refOverride: person.ref_override,
			naturalRef: person.natural_ref,
			at: new Date(person.created_at).toISOString(),
			welcomed: Boolean(person.welcomed_at),
			status: person.welcomed_at ? 'Welcomed' : person.hca_sub ? 'Logged in' : "RSVP'd",
			verification: person.verification_status,
			projects: person.projects,
			pioneer: Boolean(person.pioneer_at),
			loggedIn: Boolean(person.hca_sub),
			test: person.is_test
		}))
	};
};

const idOf = (form: FormData) => {
	const id = form.get('id');
	if (typeof id !== 'string' || !id) error(400, 'Missing person.');
	return id;
};

export const actions: Actions = {
	test: async ({ locals, request }) => {
		requireAdmin(locals);
		const form = await request.formData();
		await setTest(idOf(form), form.get('on') === 'on');
	},
	pioneer: async ({ locals, request }) => {
		requireAdmin(locals);
		const form = await request.formData();
		await setPioneer(idOf(form), form.get('on') === 'on');
	},
	logout: async ({ locals, request }) => {
		requireAdmin(locals);
		await logOutEverywhere(idOf(await request.formData()));
		return { loggedOut: true };
	},
	ref: async ({ locals, request }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const ref = String(form.get('ref') ?? '')
			.trim()
			.toLowerCase()
			.slice(0, 100);
		await setRef(idOf(form), ref);
	}
};
