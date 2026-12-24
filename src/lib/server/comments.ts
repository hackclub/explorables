import { and, desc, eq, inArray, isNotNull, isNull, notInArray, sql } from 'drizzle-orm';
import { render } from 'svelte/server';
import { SLACK_COMMENTS_CHANNEL } from '$app/env/private';
import CommentBody from './CommentBody.svelte';
import { db } from './db/index.ts';
import { comments, projects, type Reaction, slackUsers, users } from './db/schema.ts';
import { commentsConfigured, customEmoji, openToken, publicChannels, SlackError, slack } from './slack.ts';
import { loadCard, sendCard } from './thread-card.ts';

export type Comment = {
	ts: string;
	slackUserId: string;
	/** their username here, else their Slack display name */
	name: string | null;
	username: string | null;
	text: string;
	blocks: unknown[] | null;
	html: string;
	reactions: Reaction[];
};
export type CommentThread = {
	comments: Comment[];
	/** display names of mentioned Slack users */
	names: Record<string, string>;
	/** custom emoji urls by name */
	emoji: Record<string, string>;
	/** names of mentioned public channels */
	channels: Record<string, string>;
};
type Thread = { id: number; slackChannel: string | null; slackThreadTs: string | null };
type SlackMessage = {
	ts: string;
	channel?: string;
	user?: string;
	text?: string;
	blocks?: unknown[];
	thread_ts?: string;
	subtype?: string;
	edited?: { ts: string };
	reactions?: { name: string; users?: string[]; count?: number }[];
};

const tsDate = (ts: string) => new Date(Number(ts) * 1000);

/** posts the project's thread in the comments channel, recording a failure instead of throwing */
export async function postThread(projectId: number, origin: string) {
	if (!commentsConfigured()) return;
	const card = await loadCard(projectId);
	if (!card || card.slack_thread_ts) return;
	try {
		const posted = await sendCard<{ channel: string; ts: string }>(
			'chat.postMessage',
			{ channel: SLACK_COMMENTS_CHANNEL ?? '' },
			card,
			origin
		);
		await db
			.update(projects)
			.set({ slackChannel: posted.channel, slackThreadTs: posted.ts, slackError: null })
			.where(eq(projects.id, projectId));
	} catch (error) {
		console.error('posting a comments thread failed', error);
		await db
			.update(projects)
			.set({ slackError: error instanceof Error ? error.message : String(error) })
			.where(eq(projects.id, projectId));
	}
}

/** deletes an unapproved project's thread unless someone has commented, false if Slack wouldn't */
export async function removeThread(projectId: number) {
	const [thread] = await db.execute<{ channel: string; ts: string }>(sql`
		select p.slack_channel as channel, p.slack_thread_ts as ts from projects p
		where p.id = ${projectId} and p.approved_at is null and p.slack_thread_ts is not null
			and not exists (select 1 from comments c where c.project_id = p.id and c.deleted_at is null)`);
	if (!thread) return true;
	try {
		await slack('chat.delete', thread);
	} catch (error) {
		if (!(error instanceof SlackError && error.code === 'message_not_found')) {
			console.error('deleting a comments thread failed', error);
			return false;
		}
	}
	await db.update(projects).set({ slackChannel: null, slackThreadTs: null }).where(eq(projects.id, projectId));
	return true;
}

const mentionedUsers = (message: { text: string; blocks: unknown[] | null }) => {
	const ids = new Set<string>();
	for (const match of message.text.matchAll(/<@([UW][A-Z0-9]+)(?:\|[^>]*)?>/g)) ids.add(match[1]);
	JSON.stringify(message.blocks ?? [], (key, value) => {
		if (key === 'user_id' && typeof value === 'string') ids.add(value);
		return value;
	});
	return ids;
};

const mentionedChannels = (message: { text: string; blocks: unknown[] | null }) => {
	const ids = new Set<string>();
	for (const match of message.text.matchAll(/<#(C[A-Z0-9]+)(?:\|[^>]*)?>/g)) ids.add(match[1]);
	JSON.stringify(message.blocks ?? [], (key, value) => {
		if (key === 'channel_id' && typeof value === 'string') ids.add(value);
		return value;
	});
	return ids;
};

const emojiNames = (message: { text: string; blocks: unknown[] | null }) => {
	const names = new Set<string>();
	for (const match of message.text.matchAll(/:([a-z0-9_+'-]+):/g)) names.add(match[1]);
	JSON.stringify(message.blocks ?? [], function (key, value) {
		if (key === 'name' && this.type === 'emoji' && !this.unicode) names.add(value);
		return value;
	});
	return names;
};

/** a project's live comments, oldest first, rendered with the viewer's mentions highlighted */
export async function listComments(projectId: number, viewer: string | null): Promise<CommentThread> {
	const rows = await db.execute<{
		ts: string;
		slack_user_id: string;
		text: string;
		blocks: unknown[] | null;
		reactions: Reaction[];
		username: string | null;
		slack_name: string | null;
	}>(sql`
		select c.ts, c.slack_user_id, c.text, c.blocks, c.reactions, u.username, su.name as slack_name
		from comments c
		left join lateral (select username from users where slack_id = c.slack_user_id and welcomed_at is not null order by welcomed_at limit 1) u on true
		left join slack_users su on su.slack_id = c.slack_user_id
		where c.project_id = ${projectId} and c.deleted_at is null
		order by c.ts::numeric`);
	const list = rows.map((row) => ({
		ts: row.ts,
		slackUserId: row.slack_user_id,
		name: row.username ?? row.slack_name,
		username: row.username,
		text: row.text,
		blocks: row.blocks,
		reactions: row.reactions
	}));
	const authors = Object.fromEntries(list.map((c) => [c.slackUserId, c.name ?? undefined]));
	const reactions = list.flatMap((c) => c.reactions);
	const [{ html, names, emoji, channels }, reactors, reactionEmoji] = await Promise.all([
		renderSlackText(list, viewer, authors),
		displayNames([...new Set(reactions.flatMap((r) => r.users))]),
		emojiUrls(new Set(reactions.map((r) => r.name.split('::')[0])))
	]);
	return {
		comments: list.map((comment, i) => ({ ...comment, html: html[i] })),
		names: { ...reactors.names, ...names },
		emoji: { ...reactionEmoji, ...emoji },
		channels
	};
}

type SlackText = { text: string; blocks: unknown[] | null };

/** renders Slack text and blocks to html, looking up the names, channels and custom emoji they mention */
export async function renderSlackText(
	items: SlackText[],
	viewer: string | null,
	known: Record<string, string | undefined> = {}
) {
	const mentioned = [...new Set(items.flatMap((item) => [...mentionedUsers(item)]))];
	const wanted = new Set(items.flatMap((item) => [...emojiNames(item)]));
	const channelIds = new Set(items.flatMap((item) => [...mentionedChannels(item)]));
	const [{ names, usernames }, emoji, channels] = await Promise.all([
		displayNames(mentioned),
		emojiUrls(wanted),
		channelNames(channelIds)
	]);
	const directory = {
		getUser: (id: string) => {
			const name = names[id] ?? known[id];
			return name ? { id, name } : undefined;
		},
		getChannel: (id: string) => (channels[id] ? { id, name: channels[id] } : undefined),
		getCustomEmoji: (name: string) => emoji[name]
	};
	// an account here links to its profile, anyone else to their Slack profile
	const links = {
		user: (id: string) => (usernames[id] ? `/users/${usernames[id]}` : `https://hackclub.slack.com/team/${id}`),
		channel: (id: string) => `https://hackclub.slack.com/archives/${id}`
	};
	const html = items.map(({ text, blocks }) => {
		const { body } = render(CommentBody, { props: { text, blocks, directory, viewer, links } });
		// never hydrated, so svelte's hydration markers can go
		return body.replace(/<!--.*?-->/gs, '');
	});
	return { html, names, emoji, channels };
}

async function displayNames(slackIds: string[]) {
	if (!slackIds.length) return { names: {} as Record<string, string>, usernames: {} as Record<string, string> };
	const [known, slackOnly] = await Promise.all([
		// newest first, so the oldest account with that slack id wins, as in listComments
		db
			.select({ slackId: users.slackId, name: users.username })
			.from(users)
			.where(and(inArray(users.slackId, slackIds), isNotNull(users.welcomedAt)))
			.orderBy(desc(users.welcomedAt)),
		db
			.select({ slackId: slackUsers.slackId, name: slackUsers.name })
			.from(slackUsers)
			.where(inArray(slackUsers.slackId, slackIds))
	]);
	const usernames = Object.fromEntries(
		known.flatMap((row) => (row.slackId && row.name ? [[row.slackId, row.name]] : []))
	);
	return { names: Object.fromEntries([...slackOnly, ...known].map((row) => [row.slackId, row.name])), usernames };
}

// waits briefly, so a slow Slack never holds up a page
const soon = <T>(promise: Promise<T>) =>
	Promise.race([promise, new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500))]).catch(() => null);

const channelInfo = new Map<string, Promise<string | null>>();
const CHANNEL_ID = /^[CG][A-Z0-9]{2,20}$/;

// names public channels only
async function channelNames(ids: Set<string>): Promise<Record<string, string>> {
	if (!ids.size || !commentsConfigured()) return {};
	// comments decide which ids show up here, so only real-looking ones get looked up, and the cache can't grow forever
	const wanted = [...ids].filter((id) => CHANNEL_ID.test(id)).slice(0, 200);
	if (channelInfo.size > 5000) channelInfo.clear();
	for (const id of wanted) {
		if (channelInfo.has(id)) continue;
		const name = slack<{ channel: { name: string; is_private: boolean } }>('conversations.info', { channel: id }).then(
			({ channel }) => (channel.is_private ? null : channel.name),
			() => null
		);
		channelInfo.set(id, name);
	}
	const named = await Promise.all(
		wanted.map(async (id) => [id, await soon(channelInfo.get(id) as Promise<string | null>)])
	);
	return Object.fromEntries(named.filter((entry): entry is [string, string] => Boolean(entry[1])));
}

/** public channels to #mention, by name */
export async function searchChannels(query: string) {
	const names = await publicChannels();
	const q = query.toLowerCase();
	// like Slack, any part of a name can match, but a name that starts with it comes first
	const rank = (name: string) => (name === q ? 0 : name.startsWith(q) ? 1 : 2);
	return [...names]
		.filter(([, name]) => name.startsWith(q) || name.split(/[-_]/).some((part) => part.startsWith(q)))
		.sort((a, b) => rank(a[1]) - rank(b[1]) || a[1].length - b[1].length)
		.slice(0, 10)
		.map(([id, name]) => ({ id, name }));
}

/** custom emoji by name, alphabetical, for the picker */
export async function searchEmoji(query: string) {
	const urls = await customEmoji();
	const q = query.toLowerCase();
	return [...urls]
		.filter(([name]) => name.includes(q))
		.sort(([a], [b]) => Number(!a.startsWith(q)) - Number(!b.startsWith(q)) || a.localeCompare(b))
		.slice(0, q ? 50 : 300)
		.map(([name, url]) => ({ name, url }));
}

async function emojiUrls(names: Set<string>): Promise<Record<string, string>> {
	if (!names.size || !commentsConfigured()) return {};
	const urls = await soon(customEmoji());
	if (!urls) return {};
	return Object.fromEntries([...names].flatMap((name) => (urls.has(name) ? [[name, urls.get(name) as string]] : [])));
}

// looks up Slack names for authors and mentions with no account here, at most daily
async function learnNames(slackIds: Set<string>) {
	if (!slackIds.size) return;
	const ids = [...slackIds];
	const [withAccounts, fresh] = await Promise.all([
		db
			.select({ id: users.slackId })
			.from(users)
			.where(and(inArray(users.slackId, ids), isNotNull(users.welcomedAt))),
		db
			.select({ id: slackUsers.slackId })
			.from(slackUsers)
			.where(and(inArray(slackUsers.slackId, ids), sql`${slackUsers.updatedAt} > now() - interval '1 day'`))
	]);
	const skip = new Set([...withAccounts, ...fresh].map((row) => row.id));
	for (const id of ids.filter((id) => !skip.has(id))) {
		try {
			const { user } = await slack<{
				user: { name: string; profile?: { display_name?: string; real_name?: string } };
			}>('users.info', { user: id });
			const name = user.profile?.display_name || user.profile?.real_name || user.name;
			await db
				.insert(slackUsers)
				.values({ slackId: id, name })
				.onConflictDoUpdate({ target: slackUsers.slackId, set: { name, updatedAt: new Date() } });
		} catch (error) {
			console.error('looking up a Slack name failed', error);
		}
	}
}

/** looks up whoever the text mentions, so their names are saved before it renders */
export async function learnMentionedNames(item: { text: string; blocks: unknown[] | null }) {
	if (!commentsConfigured()) return;
	// a message stuffed with mentions shouldn't turn into hundreds of Slack lookups
	await learnNames(new Set([...mentionedUsers(item)].slice(0, 50)));
}

const membersLearned = new Map<string, number>();
const membersReady = new Set<string>();

// learns the names of everyone in the channel, at most every ten minutes
function learnChannelMembers(channel: string): Promise<void> {
	if (Date.now() - (membersLearned.get(channel) ?? 0) < 600_000) return Promise.resolve();
	membersLearned.set(channel, Date.now());
	return (async () => {
		const ids = new Set<string>();
		let cursor: string | undefined;
		do {
			const page: { members: string[]; response_metadata?: { next_cursor?: string } } = await slack(
				'conversations.members',
				{ channel, cursor, limit: 1000 }
			);
			for (const id of page.members) ids.add(id);
			cursor = page.response_metadata?.next_cursor || undefined;
		} while (cursor);
		await learnNames(ids);
	})().catch((error) => console.error('learning channel members failed', error));
}

/** people to @mention: accounts here and Slack users seen in the channel, by name */
export async function searchPeople(channel: string, query: string) {
	const learning = learnChannelMembers(channel);
	// waits only the first time, so later searches never wait on Slack
	if (!membersReady.has(channel)) await learning.finally(() => membersReady.add(channel));
	const pattern = `${query.replace(/[\\%_]/g, '\\$&')}%`;
	return [
		...(await db.execute<{ id: string; name: string }>(sql`
			with accounts as (
				select distinct on (slack_id) slack_id as id, username as name
				from users where slack_id is not null and welcomed_at is not null
				order by slack_id, welcomed_at
			)
			select id, name from (
				select id, name from accounts
				union all
				select su.slack_id, su.name from slack_users su
				where not exists (select 1 from users u where u.slack_id = su.slack_id and u.welcomed_at is not null)
			) people
			where name ilike ${pattern}
			order by name
			limit 10`))
	];
}

const notifyComments = (projectId: number) => db.execute(sql`select pg_notify('comments', ${String(projectId)})`);

const readReactions = (list: SlackMessage['reactions'] = []): Reaction[] =>
	list.map(({ name, users = [], count }) => ({ name, users, count: count ?? users.length }));

/** `complete` when the message is the whole truth, so no reactions means none, as from conversations.replies */
async function saveMessage(projectId: number, message: SlackMessage, { notify = true, complete = false } = {}) {
	if (!message.user) return;
	const reactions = message.reactions || complete ? { reactions: readReactions(message.reactions) } : {};
	const values = {
		...reactions,
		text: message.text ?? '',
		blocks: message.blocks ?? null,
		editedAt: message.edited ? tsDate(message.edited.ts) : null,
		deletedAt: null,
		updatedAt: new Date()
	};
	await db
		.insert(comments)
		.values({ projectId, ts: message.ts, slackUserId: message.user, createdAt: tsDate(message.ts), ...values })
		.onConflictDoUpdate({ target: [comments.projectId, comments.ts], set: values });
	const reactors = (message.reactions ?? []).flatMap((r) => r.users ?? []).slice(0, 50);
	await learnNames(new Set([message.user, ...reactors]));
	await learnMentionedNames(values);
	if (notify) await notifyComments(projectId);
}

async function markDeleted(projectId: number, ts: string) {
	await db
		.update(comments)
		.set({ deletedAt: new Date(), updatedAt: new Date() })
		.where(and(eq(comments.projectId, projectId), eq(comments.ts, ts), isNull(comments.deletedAt)));
	await notifyComments(projectId);
}

async function threadProject(channel: string | undefined, threadTs: string | undefined) {
	if (!channel || !threadTs) return null;
	const [project] = await db
		.select({ id: projects.id })
		.from(projects)
		.where(and(eq(projects.slackChannel, channel), eq(projects.slackThreadTs, threadTs)));
	return project ?? null;
}

const isReply = (message: SlackMessage | undefined): message is SlackMessage & { thread_ts: string } =>
	Boolean(message?.thread_ts && message.ts !== message.thread_ts);
const SHOWN_SUBTYPES = new Set([undefined, 'thread_broadcast', 'file_share', 'me_message']);

/** applies a message event from the Events API to the thread it belongs to, if any */
export async function handleMessageEvent(event: {
	channel?: string;
	subtype?: string;
	message?: SlackMessage;
	previous_message?: SlackMessage;
	deleted_ts?: string;
	ts: string;
	thread_ts?: string;
	user?: string;
}) {
	if (event.subtype === 'message_changed') {
		if (!isReply(event.message)) return;
		const project = await threadProject(event.channel, event.message.thread_ts);
		if (project) await saveMessage(project.id, event.message);
	} else if (event.subtype === 'message_deleted') {
		if (!isReply(event.previous_message) || !event.deleted_ts) return;
		const project = await threadProject(event.channel, event.previous_message.thread_ts);
		if (project) await markDeleted(project.id, event.deleted_ts);
	} else if (SHOWN_SUBTYPES.has(event.subtype) && isReply(event)) {
		const project = await threadProject(event.channel, event.thread_ts);
		if (project) await saveMessage(project.id, event, { complete: true });
	}
}

function toggleReaction(list: Reaction[], name: string, user: string, on: boolean): Reaction[] {
	const found = list.find((r) => r.name === name);
	if (on && found?.users.includes(user)) return list;
	if (!on && !found?.users.includes(user)) return list;
	if (on && !found) return [...list, { name, users: [user], count: 1 }];
	return list
		.map((r) =>
			r.name !== name
				? r
				: on
					? { ...r, users: [...r.users, user], count: r.count + 1 }
					: { ...r, users: r.users.filter((u) => u !== user), count: r.count - 1 }
		)
		.filter((r) => r.count > 0);
}

async function applyReaction(channel: string, ts: string, name: string, user: string, on: boolean) {
	const rows = await db
		.select({ id: comments.id, projectId: comments.projectId, reactions: comments.reactions })
		.from(comments)
		.innerJoin(projects, eq(projects.id, comments.projectId))
		.where(and(eq(projects.slackChannel, channel), eq(comments.ts, ts)));
	for (const row of rows) {
		const next = toggleReaction(row.reactions, name, user, on);
		if (next === row.reactions) continue;
		await db.update(comments).set({ reactions: next, updatedAt: new Date() }).where(eq(comments.id, row.id));
		await learnNames(new Set([user]));
		await notifyComments(row.projectId);
	}
}

// our own reactions come back from Slack as events, in any order; for a moment after a click, one that disagrees with it is an echo of an earlier click
const lastClick = new Map<string, { on: boolean; at: number }>();
const ECHO_MS = 10_000;

function rememberClick(key: string, on: boolean) {
	if (lastClick.size > 5000) lastClick.clear();
	lastClick.set(key, { on, at: Date.now() });
}

function isStaleEcho(key: string, on: boolean) {
	const click = lastClick.get(key);
	return Boolean(click && Date.now() - click.at < ECHO_MS && click.on !== on);
}

/** applies a reaction_added or reaction_removed event to the comment it's on, if any */
export async function handleReactionEvent(event: {
	type: string;
	user?: string;
	reaction?: string;
	item?: { type?: string; channel?: string; ts?: string };
}) {
	const { item, user, reaction } = event;
	if (item?.type !== 'message' || !item.channel || !item.ts || !user || !reaction) return;
	const on = event.type === 'reaction_added';
	if (isStaleEcho(`${item.channel} ${item.ts} ${reaction} ${user}`, on)) return;
	await applyReaction(item.channel, item.ts, reaction, user, on);
}

/** reads the whole thread again from Slack, for when events were missed */
export async function resyncComments(project: Thread) {
	if (!project.slackChannel || !project.slackThreadTs) return;
	const seen: string[] = [];
	let cursor: string | undefined;
	do {
		const page: { messages: SlackMessage[]; response_metadata?: { next_cursor?: string } } = await slack(
			'conversations.replies',
			{ channel: project.slackChannel, ts: project.slackThreadTs, cursor, limit: 200 }
		);
		for (const message of page.messages) {
			if (message.ts === project.slackThreadTs || !message.user) continue;
			seen.push(message.ts);
			await saveMessage(project.id, message, { notify: false, complete: true });
		}
		cursor = page.response_metadata?.next_cursor || undefined;
	} while (cursor);
	await db
		.update(comments)
		.set({ deletedAt: new Date(), updatedAt: new Date() })
		.where(
			and(
				eq(comments.projectId, project.id),
				isNull(comments.deletedAt),
				seen.length ? notInArray(comments.ts, seen) : undefined
			)
		);
	await notifyComments(project.id);
}

type CommentPayload = { text: string; blocks: unknown[] };

/** a composer payload Slack can take, or null */
export function readPayload(value: unknown): CommentPayload | null {
	if (!value || typeof value !== 'object') return null;
	const { text, blocks } = value as Record<string, unknown>;
	if (typeof text !== 'string' || !text.trim() || text.length > 4000) return null;
	// no pinging the whole channel from a comment box
	if (/<!(channel|here|everyone)\b/.test(text)) return null;
	const rich = readRichText(blocks);
	return rich ? { text, blocks: rich } : null;
}

// what Slack does to a posted message's text, for blocks that never go through Slack
const URL_IN_TEXT = /https?:\/\/[^\s<>]*[^\s<>.,;:!?)\]'"]/g;
type Element = { type: string; text?: string; elements?: Element[]; [key: string]: unknown };
const linkifyElements = (elements: Element[]): Element[] =>
	elements.flatMap((element) => {
		if (element.elements) return [{ ...element, elements: linkifyElements(element.elements) }];
		if (element.type !== 'text' || !element.text || element.style) return [element];
		const parts: Element[] = [];
		let last = 0;
		for (const match of element.text.matchAll(URL_IN_TEXT)) {
			if (match.index > last) parts.push({ type: 'text', text: element.text.slice(last, match.index) });
			parts.push({ type: 'link', url: match[0] });
			last = match.index + match[0].length;
		}
		if (!parts.length) return [element];
		if (last < element.text.length) parts.push({ type: 'text', text: element.text.slice(last) });
		return parts;
	});

/** turns the http(s) urls in rich_text blocks' plain text into links */
export const linkifyRichText = (blocks: unknown[]) => linkifyElements(blocks as Element[]);

// the composer sends headings and dividers as their own blocks, which Slack takes from a user token too
const composerBlock = (block: unknown) => {
	if (!block || typeof block !== 'object') return false;
	const { type, text } = block as { type?: unknown; text?: { type?: unknown; text?: unknown } };
	if (type === 'header') return text?.type === 'plain_text' && typeof text.text === 'string';
	return type === 'rich_text' || type === 'divider';
};

/** every block and element type in some blocks, for logs */
export function blockTypes(blocks: unknown): string[] {
	const types = new Set<string>();
	const walk = (value: unknown) => {
		if (Array.isArray(value)) value.forEach(walk);
		else if (value && typeof value === 'object') {
			const { type, elements } = value as { type?: unknown; elements?: unknown };
			if (typeof type === 'string') types.add(type.slice(0, 40));
			walk(elements);
		}
	};
	walk(blocks);
	return [...types].slice(0, 30);
}

/** the composer's blocks, or null if they're anything else */
export function readRichText(blocks: unknown): unknown[] | null {
	if (!Array.isArray(blocks) || blocks.length > 50 || JSON.stringify(blocks).length > 40_000) return null;
	if (!blocks.every(composerBlock)) return null;
	return /"type":"broadcast"/.test(JSON.stringify(blocks)) ? null : blocks;
}

const RECONNECT = new Set(['token_revoked', 'invalid_auth', 'account_inactive', 'not_authed', 'missing_scope']);

/** 'reconnect' when their Slack token is gone or stopped working */
export type CommentProblem = 'reconnect' | 'not_yours' | 'rejected' | 'failed';

async function asUser<T>(
	account: { id: string; slackToken: string | null },
	run: (token: string) => Promise<T>
): Promise<T | CommentProblem> {
	const token = account.slackToken && openToken(account.slackToken);
	if (!token) return 'reconnect';
	try {
		return await run(token);
	} catch (error) {
		if (error instanceof SlackError && RECONNECT.has(error.code)) {
			console.error(`clearing a Slack token after ${error.method}: ${error.code}`);
			await db.update(users).set({ slackToken: null }).where(eq(users.id, account.id));
			return 'reconnect';
		}
		if (error instanceof SlackError && ['cant_update_message', 'cant_delete_message'].includes(error.code)) {
			return 'not_yours';
		}
		if (error instanceof SlackError && error.code.startsWith('invalid_blocks')) {
			console.error('Slack turned down a comment', error);
			return 'rejected';
		}
		console.error('a comment failed', error);
		return 'failed';
	}
}

type Account = { id: string; slackId: string | null; slackToken: string | null };
type ReadyThread = Thread & { slackChannel: string; slackThreadTs: string };

// people have to be in a channel to post or react in it, so the bot adds them and it runs again
async function asMember<T>(project: ReadyThread, account: Account, run: () => Promise<T>): Promise<T> {
	return run().catch(async (error) => {
		if (!(error instanceof SlackError) || !['not_in_channel', 'channel_not_found'].includes(error.code)) throw error;
		const invited = await slack('conversations.invite', {
			channel: project.slackChannel,
			users: account.slackId ?? ''
		}).then(
			() => true,
			(inviteError) => {
				// the bot's problem, not theirs, so their token stays
				console.error('inviting a commenter failed', inviteError);
				return false;
			}
		);
		if (!invited) throw error;
		return run();
	});
}

export function postComment(project: ReadyThread, account: Account, payload: CommentPayload) {
	return asUser(account, async (token) => {
		// a plain-text post has no blocks, so Slack formats its mrkdwn
		const content = payload.blocks.length ? payload : { text: payload.text };
		const args = { channel: project.slackChannel, thread_ts: project.slackThreadTs, ...content };
		const posted = await asMember(project, account, () =>
			slack<{ message: SlackMessage }>('chat.postMessage', args, token)
		);
		await saveMessage(project.id, { ...posted.message, thread_ts: project.slackThreadTs }, { complete: true });
		return null;
	});
}

export const REACTION_NAME = /^[a-z0-9_+'-]{1,80}(::skin-tone-[2-6])?$/;

/** adds or removes the account's reaction on a comment, as them */
export async function reactToComment(project: ReadyThread, account: Account, ts: string, name: string, on: boolean) {
	const [row] = await db
		.select({ id: comments.id })
		.from(comments)
		.where(and(eq(comments.projectId, project.id), eq(comments.ts, ts), isNull(comments.deletedAt)));
	if (!row || !account.slackId) return 'failed' as const;
	const slackId = account.slackId;
	return asUser(account, async (token) => {
		rememberClick(`${project.slackChannel} ${ts} ${name} ${slackId}`, on);
		const args = { channel: project.slackChannel, timestamp: ts, name };
		await asMember(project, account, () =>
			slack(on ? 'reactions.add' : 'reactions.remove', args, token).catch((error) => {
				// already in the state asked for, which a double click or a slow event can do
				if (error instanceof SlackError && ['already_reacted', 'no_reaction'].includes(error.code)) return;
				throw error;
			})
		);
		await applyReaction(project.slackChannel, ts, name, slackId, on);
		return null;
	});
}

async function ownComment(project: ReadyThread, account: Account, ts: string) {
	const [row] = await db
		.select({ slackUserId: comments.slackUserId })
		.from(comments)
		.where(and(eq(comments.projectId, project.id), eq(comments.ts, ts), isNull(comments.deletedAt)));
	return Boolean(row && account.slackId && row.slackUserId === account.slackId);
}

export async function editComment(project: ReadyThread, account: Account, ts: string, payload: CommentPayload) {
	if (!(await ownComment(project, account, ts))) return 'not_yours';
	return asUser(account, async (token) => {
		const updated = await slack<{ message: SlackMessage }>(
			'chat.update',
			{ channel: project.slackChannel, ts, ...payload },
			token
		);
		await saveMessage(project.id, { edited: { ts: String(Date.now() / 1000) }, ...updated.message, ts });
		return null;
	});
}

export async function deleteComment(project: ReadyThread, account: Account, ts: string) {
	if (!(await ownComment(project, account, ts))) return 'not_yours';
	return asUser(account, async (token) => {
		await slack('chat.delete', { channel: project.slackChannel, ts }, token);
		await markDeleted(project.id, ts);
		return null;
	});
}

const listeners = new Map<number, Set<() => void>>();
let listening: Promise<unknown> | null = null;

/** calls `listener` whenever the project's comments change, on any server */
export async function watchComments(projectId: number, listener: () => void) {
	listening ??= db.$client
		.listen('comments', (payload) => {
			for (const fn of listeners.get(Number(payload)) ?? []) fn();
		})
		.catch((error) => {
			listening = null;
			throw error;
		});
	await listening;
	const set = listeners.get(projectId) ?? new Set();
	set.add(listener);
	listeners.set(projectId, set);
	return () => {
		set.delete(listener);
		if (!set.size) listeners.delete(projectId);
	};
}
