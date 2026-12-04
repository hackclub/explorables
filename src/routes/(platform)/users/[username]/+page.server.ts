import { error, redirect } from '@sveltejs/kit';
import { findAccountByUsername } from '#lib/server/accounts.ts';
import { activityOf, favoritesOf, projectsBy } from '#lib/server/projects.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	const user = await findAccountByUsername(params.username);
	if (!user) error(404, 'No explorer by that name.');
	if (user.username !== params.username) redirect(301, `/users/${user.username}`);
	const mine = locals.account?.id === user.id;
	const [projects, favorites, activity] = await Promise.all([
		projectsBy(user.id, { drafts: mine }),
		favoritesOf(user.id),
		activityOf(user.id)
	]);
	const shipped = await projectsBy(user.id, { drafts: false });
	const featured = shipped.find((p) => p.id === user.featuredProjectId) ?? shipped[0] ?? null;
	return {
		user: {
			username: user.username,
			bio: user.bio,
			location: user.location,
			joinedAt: user.createdAt.toISOString(),
			slackId: user.slackId
		},
		mine,
		projects,
		favorites,
		featured,
		activity: activity.map((a) => ({ ...a, at: a.at.toISOString() }))
	};
};
