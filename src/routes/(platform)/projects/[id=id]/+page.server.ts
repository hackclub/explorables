import { error, fail, redirect } from '@sveltejs/kit';
import { normalizeFlag, REVIEW_NOTE_MAX } from '#lib/flags.ts';
import {
	CONTRIBUTION_MAX,
	PROJECT_MAX,
	type ProjectInput,
	readProjectForm,
	validateProject
} from '#lib/project-form.ts';
import { requireAccount } from '#lib/server/accounts.ts';
import { projectNeighbors, readProjectFilters } from '#lib/server/admin.ts';
import { listComments, postThread, resyncComments } from '#lib/server/comments.ts';
import {
	addFlag,
	flagsInUse,
	histories,
	otherShips,
	projectFlagsOf,
	removeFlag,
	reviewNoteOf,
	setReviewNote,
	shipHackatime
} from '#lib/server/flags.ts';
import {
	canEditProject,
	embeddable,
	loadEditableProject,
	loadOwnProject,
	ownHosts,
	readThumbnail
} from '#lib/server/project-actions.ts';
import {
	clearThumbnail,
	type FullProject,
	getProject,
	isAuthor,
	missingContributions,
	reviewShip,
	saveThumbnail,
	setContribution,
	setReaction,
	shipProject,
	similarProjects,
	tagSuggestions,
	undoApproval,
	undoSendBack,
	updateProject
} from '#lib/server/projects.ts';
import { commentsConfigured, connectConfigured } from '#lib/server/slack.ts';
import { inviteCodeFor, leaveTeam, removeFromTeam, resetInvite, TEAM_MAX } from '#lib/server/teams.ts';
import { REFRESH, refreshThreadSoon } from '#lib/server/thread-card.ts';
import { verifiedViewCount } from '#lib/server/views.ts';
import {
	canShip as canShipAs,
	HOURS_MAX,
	JUSTIFICATION_MAX,
	REASON_MAX,
	SHIP_TEXT_MAX,
	TOKENS_MAX
} from '#lib/shipping.ts';
import { SHIPPING_OPENS } from '$app/env/private';
import type { Actions, PageServerLoad } from './$types';

const canShip = (locals: App.Locals) => canShipAs(locals.account, locals.isAdmin, SHIPPING_OPENS);
const notYet = SHIPPING_OPENS
	? `Shipping opens ${SHIPPING_OPENS.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'America/New_York' })}.`
	: 'Shipping is coming soon.';

export const load: PageServerLoad = async ({ params, locals, url }) => {
	const project = await getProject(params.id, locals.account?.id ?? null);
	const mine = Boolean(project && isAuthor(project, locals.account?.id));
	if (!project || (!project.approvedAt && !mine && !locals.isAdmin)) error(404, 'No explorable here.');
	// admins get edit controls on others' projects only in edit mode
	const editing = locals.isAdmin && url.searchParams.has('edit');
	const canEdit = canEditProject(project, locals.account, editing);
	const code = mine && !project.approvedAt ? await inviteCodeFor(project.id) : null;
	const team = project.authors.length > 1;
	return {
		project: {
			...project,
			// teammates don't see each other's
			contributions: locals.isAdmin ? project.contributions : [],
			ship: mine || locals.isAdmin ? project.ship : null,
			approvedAt: project.approvedAt?.toISOString() ?? null,
			createdAt: undefined,
			slackChannel: undefined,
			slackError: locals.isAdmin ? project.slackError : null
		},
		// each logged-in viewer once, for admins to judge the public count
		verifiedViews: locals.isAdmin && project.approvedAt ? await verifiedViewCount(project.id) : null,
		mine,
		canEdit,
		contribution:
			team && canEdit
				? {
						mine: project.contributions.find((c) => c.userId === locals.account?.id)?.text ?? null,
						waitingOn: missingContributions(project).map((author) => author.username)
					}
				: null,
		canShip: canShip(locals),
		notYet,
		suggestions: canEdit ? await tagSuggestions() : [],
		team: code
			? {
					invite: `${url.origin}/join/${code}`,
					max: TEAM_MAX,
					madeIt: project.createdBy === locals.account?.id || editing
				}
			: null,
		editing,
		review: locals.isAdmin && url.searchParams.has('review') ? await reviewData(project, url) : null,
		similar: project.approvedAt ? await similarProjects(project.id, project.tags) : [],
		comments: project.slackThreadTs ? await listComments(project.id, locals.account?.slackId ?? null) : null,
		slack: {
			canConnect: connectConfigured(),
			connected: Boolean(locals.account?.slackToken),
			thread:
				project.slackChannel && project.slackThreadTs
					? `https://hackclub.slack.com/archives/${project.slackChannel}/p${project.slackThreadTs.replace('.', '')}`
					: null
		}
	};
};

async function reviewData(project: FullProject, url: URL) {
	const filters = readProjectFilters(url.searchParams);
	const [flags, flagSuggestions, others, nav, hackatime, note, history] = await Promise.all([
		projectFlagsOf(project.id),
		flagsInUse(),
		otherShips(project.id),
		projectNeighbors(project.publicId, filters),
		project.ship ? shipHackatime(project.ship.id) : null,
		reviewNoteOf(project.id),
		histories([project.id])
	]);
	return {
		flags,
		flagSuggestions: [...flagSuggestions],
		note,
		history: history.get(project.id) ?? [],
		others: others.map((ship) => ({
			publicId: ship.public_id,
			title: ship.title,
			at: new Date(ship.at).toISOString(),
			hoursSpent: ship.hours_spent,
			decision: ship.decision
		})),
		hackatime,
		nav
	};
}

async function react(kind: 'like' | 'favorite', { request, locals, url, params }: Parameters<Actions[string]>[0]) {
	const account = requireAccount(locals, url);
	const project = await getProject(params.id, account.id);
	if (!project?.approvedAt) error(404, 'No explorable here.');
	const form = await request.formData();
	await setReaction(kind, project.id, account.id, form.get('on') === 'true');
	refreshThreadSoon(project.id, url.origin, REFRESH.now);
}

export const actions: Actions = {
	like: (event) => react('like', event),
	favorite: (event) => react('favorite', event),
	edit: async ({ request, locals, url, params }) => {
		const account = requireAccount(locals, url);
		const project = await loadEditableProject(params.id, account, locals.isAdmin);
		const form = await request.formData();
		const field = String(form.get('field') ?? '');
		// shipped projects keep what reviewers look at
		const shipped = Boolean(project.approvedAt || (project.ship && project.ship.decision !== 'sent_back'));
		if (field === 'thumbnail' && form.has('remove')) {
			if (shipped) return fail(400, { field, value: '', problem: 'Keep a thumbnail on your shipped explorable.' });
			await clearThumbnail(project.id);
			return;
		}
		if (field === 'thumbnail') {
			const { image, problem } = await readThumbnail(form);
			if (!image) return fail(400, { field, value: '', problem: problem ?? 'Choose a thumbnail.' });
			await saveThumbnail(project, image.bytes, image.type);
			refreshThreadSoon(project.id, url.origin, REFRESH.now);
			return;
		}
		if (!Object.hasOwn(PROJECT_MAX, field)) error(400, 'Unknown project field.');
		const key = field as keyof ProjectInput;
		const value = readProjectForm(form)[key];
		if (shipped && !value && ['play_url', 'source_url', 'description', 'inspiration'].includes(key)) {
			return fail(400, { field, value, problem: 'Keep a link on your shipped explorable.' });
		}
		const input = {
			title: project.title,
			description: '',
			inspiration: '',
			play_url: '',
			source_url: '',
			tags: '',
			[key]: value
		};
		const { values, errors } = validateProject(input, ownHosts(url));
		const problem = errors[key];
		if (problem) return fail(400, { field, value, problem });

		if (key === 'play_url') {
			await updateProject(project.id, {
				playUrl: values.playUrl,
				embed: (await embeddable(values.playUrl, url)) ?? project.embed
			});
		} else if (key === 'source_url') {
			await updateProject(project.id, { sourceUrl: values.sourceUrl });
		} else {
			await updateProject(project.id, { [key]: values[key] });
			refreshThreadSoon(project.id, url.origin, REFRESH.now);
		}
	},
	ship: async ({ request, locals, url, params }) => {
		const account = requireAccount(locals, url);
		const project = await loadOwnProject(params.id, account, locals.isAdmin);
		if (!canShip(locals)) return fail(403, { shipProblem: notYet });
		if (!project.thumbnailUrl || !project.playUrl || !project.sourceUrl) {
			return fail(400, { shipProblem: 'Add a play link, source link, and thumbnail before shipping.' });
		}
		if (!project.description) return fail(400, { shipProblem: 'Add a description before shipping.' });
		if (!project.inspiration) return fail(400, { shipProblem: 'Add what inspired you before shipping.' });
		const missing = missingContributions(project);
		if (missing.length) {
			return fail(400, { shipProblem: `Waiting on ${missing.map((author) => author.username).join(', ')}.` });
		}
		const form = await request.formData();
		const hoursSpent = Number(form.get('hours_spent') || Number.NaN);
		const text = (name: string) =>
			String(form.get(name) ?? '')
				.trim()
				.slice(0, SHIP_TEXT_MAX);
		const aiDeclaration = text('ai_declaration');
		if (!(hoursSpent > 0 && hoursSpent <= HOURS_MAX)) return fail(400, { shipProblem: 'Add your hours spent.' });
		if (!aiDeclaration) return fail(400, { shipProblem: 'Say how you used AI.' });
		await shipProject(project.id, account.id, { hoursSpent, aiDeclaration, comments: text('comments') || null });
	},
	contribution: async ({ request, locals, url, params }) => {
		const account = requireAccount(locals, url);
		const project = await loadOwnProject(params.id, account, false);
		if (project.approvedAt || (project.ship && project.ship.decision !== 'sent_back')) {
			return fail(400, { field: 'contribution', value: '', problem: 'It already shipped.' });
		}
		const value = String((await request.formData()).get('contribution') ?? '')
			.replace(/\s+/g, ' ')
			.trim();
		if (!value) return fail(400, { field: 'contribution', value, problem: 'Write something first.' });
		if (value.length > CONTRIBUTION_MAX) {
			return fail(400, { field: 'contribution', value, problem: `Too long (max ${CONTRIBUTION_MAX} characters).` });
		}
		await setContribution(project.id, account.id, value);
	},
	review: async ({ request, locals, params, url }) => {
		if (!locals.isAdmin) error(403, 'Admins only.');
		const project = await getProject(params.id, null);
		if (!project?.ship || project.ship.decision) error(404, 'Nothing to review.');
		const form = await request.formData();
		if (form.get('decision') === 'sent_back') {
			const reason = String(form.get('reason') ?? '')
				.trim()
				.slice(0, REASON_MAX);
			if (!reason) return fail(400, { review: 'Say why.' });
			await reviewShip(project.ship.id, { decision: 'sent_back', reason }, locals.account?.id ?? null, url.origin);
			return;
		}
		const hours = Number(form.get('hours'));
		const tokens = Number(form.get('tokens'));
		const [technicalFeatures, justification, deflation] = ['technical_features', 'justification', 'deflation'].map(
			(name) =>
				String(form.get(name) ?? '')
					.replace(/\r\n/g, '\n')
					.trim()
		);
		if (!(hours > 0 && hours <= HOURS_MAX)) return fail(400, { review: 'Add the hours.' });
		if (!(Number.isInteger(tokens) && tokens >= 0 && tokens <= TOKENS_MAX)) {
			return fail(400, { review: 'Tokens are a whole number.' });
		}
		if (!technicalFeatures || !justification) return fail(400, { review: 'Fill in the justifications.' });
		if ([technicalFeatures, justification, deflation].some((text) => text.length > JUSTIFICATION_MAX)) {
			return fail(400, { review: 'That is too long.' });
		}
		await reviewShip(
			project.ship.id,
			{ decision: 'approved', hours, tokens, technicalFeatures, justification, deflation: deflation || null },
			locals.account?.id ?? null,
			url.origin
		);
	},
	undoApproval: async ({ locals, params }) => {
		if (!locals.isAdmin) error(403, 'Admins only.');
		const project = await getProject(params.id, null);
		const problem = project?.ship ? await undoApproval(project.ship.id) : 'Nothing to undo.';
		if (problem) return fail(400, { undoProblem: problem });
	},
	undoSendBack: async ({ locals, params }) => {
		if (!locals.isAdmin) error(403, 'Admins only.');
		const project = await getProject(params.id, null);
		const undone = project?.ship && (await undoSendBack(project.ship.id));
		if (!undone) return fail(400, { undoProblem: 'Nothing to undo.' });
		if (undone.undeleted) return { undoProblem: "It's back in review, but the DM couldn't be deleted." };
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
	flag: async ({ request, locals, params }) => {
		if (!locals.isAdmin) error(403, 'Admins only.');
		if (!locals.account) return fail(400, { flagProblem: 'Pick a username first.' });
		const project = await getProject(params.id, null);
		if (!project) error(404, 'No explorable here.');
		const flag = normalizeFlag(String((await request.formData()).get('flag') ?? ''));
		if (!flag) return fail(400, { flagProblem: 'Type a flag.' });
		await addFlag(project.id, locals.account.id, flag);
	},
	note: async ({ request, locals, params }) => {
		if (!locals.isAdmin) error(403, 'Admins only.');
		if (!locals.account) return fail(400, { flagProblem: 'Pick a username first.' });
		const project = await getProject(params.id, null);
		if (!project) error(404, 'No explorable here.');
		const text = String((await request.formData()).get('note') ?? '')
			.replace(/\r\n/g, '\n')
			.trim()
			.slice(0, REVIEW_NOTE_MAX);
		await setReviewNote(project.id, locals.account.id, text);
	},
	unflag: async ({ request, locals, params }) => {
		if (!locals.isAdmin) error(403, 'Admins only.');
		const project = await getProject(params.id, null);
		if (!project) error(404, 'No explorable here.');
		await removeFlag(project.id, Number((await request.formData()).get('id')));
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
		if (!project?.approvedAt) error(404, 'No explorable here.');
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
