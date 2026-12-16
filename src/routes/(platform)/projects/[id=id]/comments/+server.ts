import { error, json } from '@sveltejs/kit';
import { and, eq, isNotNull } from 'drizzle-orm';
import {
	blockTypes,
	type CommentProblem,
	deleteComment,
	editComment,
	listComments,
	postComment,
	REACTION_NAME,
	reactToComment,
	readPayload,
	watchComments
} from '#lib/server/comments.ts';
import { db } from '#lib/server/db/index.ts';
import { projects } from '#lib/server/db/schema.ts';
import type { RequestEvent, RequestHandler } from './$types';

async function thread({ params, locals }: RequestEvent) {
	if (!locals.platform) error(404, 'No explorable here.');
	const [project] = await db
		.select({ id: projects.id, slackChannel: projects.slackChannel, slackThreadTs: projects.slackThreadTs })
		.from(projects)
		.where(and(eq(projects.publicId, params.id), isNotNull(projects.approvedAt), isNotNull(projects.slackThreadTs)));
	if (!project?.slackChannel || !project.slackThreadTs) error(404, 'No comments here.');
	return { ...project, slackChannel: project.slackChannel, slackThreadTs: project.slackThreadTs };
}

const PROBLEMS: Record<CommentProblem, [number, string]> = {
	reconnect: [401, 'Connect Slack again.'],
	not_yours: [403, "That's not yours."],
	rejected: [400, "Slack won't take that formatting."],
	failed: [502, "Couldn't reach Slack."]
};

async function respond(projectId: number, me: App.Locals['account'], problem: CommentProblem | null) {
	if (problem) return json({ problem, message: PROBLEMS[problem][1] }, { status: PROBLEMS[problem][0] });
	return json(await listComments(projectId, me?.slackId ?? null));
}

async function readBody(request: Request) {
	const body = await request.json().catch(() => null);
	const payload = readPayload(body);
	// the composer only makes what Slack takes, so a turned-down payload means the two drifted apart
	if (!payload) console.error(`turned down a comment with ${blockTypes(body?.blocks).join(', ') || 'no blocks'}`);
	return { payload, ts: typeof body?.ts === 'string' ? body.ts : null };
}

function account(locals: App.Locals) {
	if (!locals.account) error(401, 'Log in first.');
	return locals.account;
}

// a server-sent event with the whole thread whenever it changes
export const GET: RequestHandler = async (event) => {
	const project = await thread(event);
	const viewer = event.locals.account?.slackId ?? null;
	const encoder = new TextEncoder();
	let stop = () => {};
	const stream = new ReadableStream<Uint8Array>({
		async start(controller) {
			const write = (chunk: string) => {
				try {
					controller.enqueue(encoder.encode(chunk));
				} catch {
					stop();
				}
			};
			const send = async () => write(`data: ${JSON.stringify(await listComments(project.id, viewer))}\n\n`);
			const unwatch = await watchComments(project.id, send);
			const beat = setInterval(() => write(': beat\n\n'), 25_000);
			stop = () => {
				unwatch();
				clearInterval(beat);
			};
			await send();
		},
		cancel: () => stop()
	});
	return new Response(stream, {
		headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', 'x-accel-buffering': 'no' }
	});
};

export const POST: RequestHandler = async (event) => {
	const me = account(event.locals);
	const project = await thread(event);
	const { payload } = await readBody(event.request);
	if (!payload) error(400, "Can't post that.");
	return respond(project.id, me, await postComment(project, me, payload));
};

export const PATCH: RequestHandler = async (event) => {
	const me = account(event.locals);
	const project = await thread(event);
	const { payload, ts } = await readBody(event.request);
	if (!payload || !ts) error(400, "Can't post that.");
	return respond(project.id, me, await editComment(project, me, ts, payload));
};

export const DELETE: RequestHandler = async (event) => {
	const me = account(event.locals);
	const project = await thread(event);
	const { ts } = await readBody(event.request);
	if (!ts) error(400, 'Pick a comment.');
	return respond(project.id, me, await deleteComment(project, me, ts));
};

// a reaction, toggled on or off
export const PUT: RequestHandler = async (event) => {
	const me = account(event.locals);
	const project = await thread(event);
	const body = await event.request.json().catch(() => null);
	const { ts, reaction, on } = body ?? {};
	if (
		typeof ts !== 'string' ||
		typeof reaction !== 'string' ||
		!REACTION_NAME.test(reaction) ||
		typeof on !== 'boolean'
	)
		error(400, "Can't react with that.");
	return respond(project.id, me, await reactToComment(project, me, ts, reaction, on));
};
