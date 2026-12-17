import { error } from '@sveltejs/kit';
import {
	logOutEverywhere,
	PEOPLE_FILTERS,
	PEOPLE_PAGE,
	type PeopleFilter,
	peopleList,
	requireAdmin,
	setPioneer,
	setSource,
	setTest,
	sourceChoices
} from '#lib/server/admin.ts';
import { sourcePath, sourceText } from '#lib/sources.ts';
import type { Actions, PageServerLoad } from './$types';

// each campaign by itself, and each button on it, all as they read
function choicesFrom(found: { group: string; source: string; placement: string | null }[]) {
	const choices = new Map<string, string>();
	for (const { group, source, placement } of found) {
		choices.set(`${source}|`, sourceText(sourcePath(group, source, null)));
		if (placement) choices.set(`${source}|${placement}`, sourceText(sourcePath(group, source, placement)));
	}
	return [...choices].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
}

export const load: PageServerLoad = async ({ locals, url }) => {
	requireAdmin(locals);
	const show = url.searchParams.get('show');
	const filter: PeopleFilter = show && Object.hasOwn(PEOPLE_FILTERS, show) ? (show as PeopleFilter) : 'all';
	const query = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const page = Math.max(1, Math.min(10_000, Math.floor(Number(url.searchParams.get('page'))) || 1));
	// one extra row says whether there's a next page
	const found = [...(await peopleList(filter, query, page))];
	return {
		wide: true,
		filter,
		query,
		filters: Object.entries(PEOPLE_FILTERS).map(([key, { label }]) => ({ key, label })),
		page,
		first: (page - 1) * PEOPLE_PAGE + 1,
		more: found.length > PEOPLE_PAGE,
		// what an admin can credit someone to, as it reads
		sourceChoices: choicesFrom([...(await sourceChoices())]),
		people: found.slice(0, PEOPLE_PAGE).map((person) => ({
			id: person.id,
			email: person.email,
			name: [person.first_name, person.last_name].filter(Boolean).join(' '),
			username: person.username,
			slackId: person.slack_id,
			source: sourceText(sourcePath(person.source_group, person.source, person.placement)),
			autoSource: sourceText(sourcePath(person.auto_group, person.auto_source, person.auto_placement)),
			sourceValue: person.overridden
				? person.source
					? `${person.source}|${person.placement ?? ''}`
					: 'unknown'
				: 'auto',
			raw: {
				ref: person.ref,
				utm_source: person.utm_source,
				utm_medium: person.utm_medium,
				utm_campaign: person.utm_campaign,
				utm_content: person.utm_content,
				referrer: person.first_referrer,
				landing: person.first_landing,
				firstVisit: person.first_visit_at ? new Date(person.first_visit_at).toISOString() : null,
				slackCreated: person.slack_created_at ? new Date(person.slack_created_at).toISOString() : null,
				slackCreatedMonthOnly: person.slack_created_precision === 'month',
				newToHackClub: person.new_to_hack_club
			},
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
	source: async ({ locals, request }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const value = String(form.get('source') ?? 'auto').slice(0, 200);
		if (value === 'auto') return setSource(idOf(form), null);
		if (value === 'unknown') return setSource(idOf(form), { source: '', placement: null });
		const [source, placement] = value.split('|');
		if (!source) error(400, 'Pick a source.');
		await setSource(idOf(form), { source, placement: placement || null });
	}
};
