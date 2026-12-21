import { error, fail, redirect } from '@sveltejs/kit';
import { badgesFor } from '#lib/badges.ts';
import {
	BIO_MAX,
	findAccountBySlackId,
	findAccountByUsername,
	LOCATION_MAX,
	requireAccount,
	updateProfile,
	usernameProblem
} from '#lib/server/accounts.ts';
import {
	blockTypes,
	learnMentionedNames,
	linkifyRichText,
	readRichText,
	renderSlackText
} from '#lib/server/comments.ts';
import { everyProjectOf } from '#lib/server/flags.ts';
import { activityOf, favoritesOf, projectsBy } from '#lib/server/projects.ts';
import { SLACK_ID } from '#lib/username.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	if (SLACK_ID.test(params.username)) {
		const bySlack = await findAccountBySlackId(params.username);
		// temporary, since their username can change
		if (bySlack) redirect(302, `/users/${bySlack.username}`);
	}
	const user = await findAccountByUsername(params.username);
	if (!user) error(404, 'No explorer by that name.');
	if (user.username !== params.username) redirect(301, `/users/${user.username}`);
	const mine = locals.account?.id === user.id;
	const [projects, favorites, activity, bio, every] = await Promise.all([
		projectsBy(user.id, { drafts: mine }),
		favoritesOf(user.id),
		activityOf(user.id),
		user.bio ? renderSlackText([{ text: user.bio, blocks: user.bioBlocks }], locals.account?.slackId ?? null) : null,
		locals.isAdmin ? everyProjectOf(user.id) : null
	]);
	const approved = mine ? await projectsBy(user.id, { drafts: false }) : projects;
	const featured = approved.find((p) => p.id === user.featuredProjectId) ?? approved[0] ?? null;
	return {
		user: {
			username: user.username,
			bio: user.bio,
			bioHtml: bio?.html[0] ?? '',
			bioBlocks: mine ? user.bioBlocks : null,
			bioKnown: { names: bio?.names ?? {}, channels: bio?.channels ?? {}, emoji: bio?.emoji ?? {} },
			location: user.location,
			joinedAt: user.welcomedAt.toISOString(),
			slackId: user.slackId,
			badges: badgesFor(user.welcomedAt)
		},
		mine,
		pioneer: locals.isAdmin ? Boolean(user.pioneerAt) : null,
		every,
		projects,
		favorites,
		featured,
		featuredChoice: mine ? (approved.find((p) => p.id === user.featuredProjectId)?.publicId ?? '') : '',
		featuredOptions: mine ? approved.map(({ publicId, title }) => ({ publicId, title })) : [],
		activity: activity.map((a) => ({ ...a, at: a.at.toISOString() }))
	};
};

function readBlocks(raw: FormDataEntryValue | null) {
	if (typeof raw !== 'string' || !raw) return null;
	try {
		const parsed = JSON.parse(raw);
		const blocks = readRichText(parsed);
		// saved as plain text instead, so the formatting is lost without anyone seeing why
		if (!blocks) console.error(`turned down a bio with ${blockTypes(parsed).join(', ') || 'no blocks'}`);
		return blocks && linkifyRichText(blocks);
	} catch {
		return null;
	}
}

export const actions: Actions = {
	pioneer: async ({ locals, request, params }) => {
		if (!locals.isAdmin) error(403, 'Admins only.');
		const user = await findAccountByUsername(params.username);
		if (!user) error(404, 'No explorer by that name.');
		const on = (await request.formData()).get('on') === 'true';
		await updateProfile(user.id, { pioneerAt: on ? (user.pioneerAt ?? new Date()) : null });
		return { pioneer: true };
	},
	edit: async ({ locals, request, url, params }) => {
		const account = requireAccount(locals, url);
		if (params.username.toLowerCase() !== account.username.toLowerCase()) error(403, "That's not your profile.");
		const form = await request.formData();
		const field = form.get('field');
		if (field !== 'username' && field !== 'bio' && field !== 'location' && field !== 'featured') {
			error(400, 'Unknown profile field.');
		}
		const raw = form.get(field);
		const value = typeof raw === 'string' ? raw.trim().replace(/\r\n/g, '\n') : '';
		if (field === 'username') {
			const problem = await usernameProblem(value, account.id);
			if (problem) return fail(400, { field, value, problem });
			if (value === account.username) return;
			await updateProfile(account.id, { username: value });
			redirect(303, `/users/${value}`);
		}
		if (field === 'featured') {
			const approved = value ? await projectsBy(account.id, { drafts: false }) : [];
			const featured = approved.find((p) => p.publicId === value);
			if (value && !featured) return fail(400, { field, value, problem: 'Choose one of your approved projects.' });
			await updateProfile(account.id, { featuredProjectId: featured?.id ?? null });
			return;
		}
		const max = field === 'bio' ? BIO_MAX : LOCATION_MAX;
		if (value.length > max) return fail(400, { field, value, problem: `Too long (max ${max} characters).` });
		if (field === 'bio') {
			// typed without the composer, the text alone is the bio
			const blocks = readBlocks(form.get('bio_blocks'));
			const bioBlocks = value && blocks?.length ? blocks : null;
			await updateProfile(account.id, { bio: value, bioBlocks });
			await learnMentionedNames({ text: value, blocks: bioBlocks });
			return;
		}
		await updateProfile(account.id, { [field]: value });
	}
};
