import { error, fail, redirect } from '@sveltejs/kit';
import { requireAccount } from '#lib/server/accounts.ts';
import { listComments, postThread, resyncComments } from '#lib/server/comments.ts';
import { embeddable, loadOwnProject } from '#lib/server/project-actions.ts';
import {
	getProject,
	isAuthor,
	setReaction,
	shipProject,
	similarProjects,
	updateProject
} from '#lib/server/projects.ts';
import { commentsConfigured, connectConfigured } from '#lib/server/slack.ts';
import { inviteCodeFor, leaveTeam, removeFromTeam, resetInvite, TEAM_MAX } from '#lib/server/teams.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals, url }) => {
	const project = await getProject(params.id, locals.account?.id ?? null);
	const mine = Boolean(project && isAuthor(project, locals.account?.id));
	if (!project || (!project.shippedAt && !mine && !locals.isAdmin)) error(404, 'No explorable here.');
	const code = mine && !project.shippedAt ? await inviteCodeFor(project.id) : null;
	return {
		project: {
			...project,
			shippedAt: project.shippedAt?.toISOString() ?? null,
			createdAt: undefined,
			slackChannel: undefined,
			slackError: locals.isAdmin ? project.slackError : null
		},
		mine,
		team: code
			? {
					invite: `${url.origin}/join/${code}`,
					max: TEAM_MAX,
					madeIt: project.createdBy === locals.account?.id || locals.isAdmin
				}
			: null,
		similar: project.shippedAt ? await similarProjects(project.id, project.tags) : [],
		comments: project.slackThreadTs ? await listComments(project.id) : null,
		slack: {
			canConnect: connectConfigured(),
			connected: Boolean(locals.account?.slackToken)
		}
	};
};

async function react(kind: 'like' | 'favorite', { request, locals, url, params }: Parameters<Actions[string]>[0]) {
	const account = requireAccount(locals, url);
	const project = await getProject(params.id, account.id);
	if (!project?.shippedAt) error(404, 'No explorable here.');
	const form = await request.formData();
	await setReaction(kind, project.id, account.id, form.get('on') === 'true');
}

export const actions: Actions = {
	like: (event) => react('like', event),
	favorite: (event) => react('favorite', event),
	ship: async ({ locals, url, params }) => {
		const account = requireAccount(locals, url);
		const project = await loadOwnProject(params.id, account, locals.isAdmin);
		if (!project.thumbnailUrl || !project.playUrl || !project.sourceUrl) {
			redirect(303, `/projects/${project.publicId}/edit`);
		}
		await shipProject(project.id, url.origin);
	},
	resetInvite: async ({ locals, url, params }) => {
		const account = requireAccount(locals, url);
		const project = await loadOwnProject(params.id, account, locals.isAdmin);
		await resetInvite(project.id);
	},
	leave: async ({ locals, url, params }) => {
		const account = requireAccount(locals, url);
		const project = await loadOwnProject(params.id, account, false);
		const result = await leaveTeam(project.id, account.id);
		if (result === 'alone') return fail(400, { team: "You're the only one on it." });
		if (result === 'shipped') return fail(400, { team: 'It already shipped.' });
		redirect(303, '/projects');
	},
	remove: async ({ request, locals, url, params }) => {
		const account = requireAccount(locals, url);
		const project = await loadOwnProject(params.id, account, locals.isAdmin);
		if (project.createdBy !== account.id && !locals.isAdmin) error(403, "That's not your team.");
		const member = String((await request.formData()).get('member') ?? '');
		if (!project.authors.some((author) => author.id === member)) return fail(400, { team: 'Not on the team.' });
		const result = await removeFromTeam(project.id, member);
		if (result === 'creator') return fail(400, { team: "They made it, so they can't be removed." });
		if (result === 'shipped') return fail(400, { team: 'It already shipped.' });
	},
	recheck: async ({ locals, params, url }) => {
		if (!locals.isAdmin) error(403, 'Admins only.');
		const project = await getProject(params.id, null);
		if (!project) error(404, 'No explorable here.');
		const embed = await embeddable(project.playUrl, url);
		if (embed === null) return { recheck: "Couldn't tell. It stays as it was." };
		await updateProject(project.id, { embed });
		return { recheck: embed ? 'Embeds.' : 'Links out.' };
	},
	postThread: async ({ locals, params, url }) => {
		if (!locals.isAdmin) error(403, 'Admins only.');
		const project = await getProject(params.id, null);
		if (!project?.shippedAt) error(404, 'No explorable here.');
		if (!commentsConfigured()) return { slack: "Slack isn't set up." };
		await postThread(project.id, url.origin);
		const after = await getProject(params.id, null);
		return { slack: after?.slackThreadTs ? 'Posted.' : `Failed: ${after?.slackError}` };
	},
	resyncComments: async ({ locals, params }) => {
		if (!locals.isAdmin) error(403, 'Admins only.');
		const project = await getProject(params.id, null);
		if (!project?.slackThreadTs) error(404, 'No thread.');
		const failed = await resyncComments(project).then(
			() => null,
			(problem) => String(problem)
		);
		return { slack: failed ? `Failed: ${failed}` : 'Resynced.' };
	}
};
