import { fail, redirect } from '@sveltejs/kit';
import { ATTRIBUTION_COOKIE, parseAttributionCookie } from '#lib/attribution.ts';
import { validateProject } from '#lib/project-form.ts';
import { createAccount, freeUsername, updateProfile, usernameProblem } from '#lib/server/accounts.ts';
import { safeNextPath } from '#lib/server/paths.ts';
import { createProject } from '#lib/server/projects.ts';
import { signupForLogin } from '#lib/server/signups.ts';
import { invitation, joinTeam, TEAM_MAX } from '#lib/server/teams.ts';
import { TALK_ABOUT_EXAMPLES } from '#lib/talk-about.ts';
import type { Actions, PageServerLoad } from './$types';

const nextPath = (url: URL) => safeNextPath(url.searchParams.get('next'), url.origin);

// an open invite's draft becomes theirs, so they don't get one of their own
async function inviteFor(url: URL) {
	const code = nextPath(url)?.match(/^\/join\/([^/?#]+)$/)?.[1];
	if (!code) return { code: null, team: null, problem: null };
	const project = await invitation(code);
	const problem = !project
		? 'That invite link no longer works.'
		: project.shipped
			? 'That team already shipped.'
			: project.members.length >= TEAM_MAX
				? 'That team is full.'
				: null;
	const team = project && !problem ? { title: project.title, members: project.members } : null;
	return { code, team, problem };
}

function shuffled<T>(list: readonly T[]): T[] {
	const copy = [...list];
	for (let i = copy.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[copy[i], copy[j]] = [copy[j], copy[i]];
	}
	return copy;
}

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user) redirect(303, `/login?next=${encodeURIComponent(url.pathname + url.search)}`);
	if (locals.account) redirect(303, nextPath(url) ?? '/explore');
	const invite = await inviteFor(url);
	return {
		suggestion: await freeUsername(locals.user.givenName ?? ''),
		team: invite.team,
		inviteProblem: invite.problem,
		examples: shuffled(TALK_ABOUT_EXAMPLES)
	};
};

export const actions: Actions = {
	default: async ({ locals, request, url, cookies }) => {
		if (!locals.user) redirect(303, '/login');
		const form = await request.formData();
		const invite = await inviteFor(url);
		const username = String(form.get('username') ?? '').trim();
		const talkAbout = String(form.get('talk_about') ?? '')
			.replace(/\s+/g, ' ')
			.trim();
		const problem = await usernameProblem(username);
		const { values, errors } = validateProject(
			{ title: talkAbout, description: '', play_url: '', source_url: '', tags: '' },
			[]
		);
		const talkProblem =
			!invite.team && errors.title && (talkAbout ? 'Keep it under 80 characters.' : 'Tell us something!');
		if (problem || talkProblem) return fail(400, { username, talkAbout, problem, talkProblem });

		const attribution = parseAttributionCookie(cookies.get(ATTRIBUTION_COOKIE));
		const account = await createAccount(locals.user, username, attribution).catch(() => null);
		if (!account) return fail(400, { username, talkAbout, problem: 'That username is taken.', talkProblem: null });
		// links an RSVP made with this email, so stats count the person once
		await signupForLogin(locals.user).catch((error) => console.error('linking an RSVP failed', error));
		if (invite.code && invite.team) {
			const joined = await joinTeam(invite.code, account.id);
			// full or shipped since the page loaded: the invite page says which
			redirect(
				303,
				joined === 'joined' || joined === 'member'
					? `/projects/${(await invitation(invite.code))?.publicId}`
					: `/join/${invite.code}`
			);
		}
		await updateProfile(account.id, { talkAbout });
		const draft = await createProject(account.id, { ...values, embed: true });
		redirect(303, `/projects/${draft.publicId}`);
	}
};
