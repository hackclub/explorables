import { sql } from 'drizzle-orm';
import { SITE_ORIGIN } from '$app/env/private';
import { db } from './db/index.ts';
import { commentsConfigured, SlackError, slack } from './slack.ts';
import { objectUrl, slackImageKey } from './storage.ts';
import { VIEW_COUNT } from './views.ts';

type Card = {
	public_id: string;
	title: string;
	description: string;
	tags: string[];
	thumbnail_key: string | null;
	example_by: string | null;
	slack_channel: string | null;
	slack_thread_ts: string | null;
	authors: { username: string; slackId: string | null }[];
	likes: number;
	favorites: number;
	views: number;
};

export const escapeMrkdwn = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// slack's card block caps each field's length
const clip = (text: string, max: number) => {
	if (escapeMrkdwn(text).length <= max) return escapeMrkdwn(text);
	let raw = text.slice(0, max);
	while (escapeMrkdwn(raw).length > max - 3) raw = raw.slice(0, -1);
	return `${escapeMrkdwn(raw.trimEnd())}...`;
};
const list = (names: string[]) =>
	names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

export async function loadCard(projectId: number) {
	const [card] = await db.execute<Card>(sql`
		select p.public_id, p.title, p.description, p.tags, p.thumbnail_key, p.example_by, p.slack_channel, p.slack_thread_ts,
			coalesce((select json_agg(json_build_object('username', u.username, 'slackId', u.slack_id) order by u.id = p.created_by desc, pa.position, pa.created_at)
				from project_authors pa join users u on u.id = pa.user_id where pa.project_id = p.id), '[]') as authors,
			(select count(*)::int from likes l where l.project_id = p.id) as likes,
			(select count(*)::int from favorites f where f.project_id = p.id) as favorites,
			${VIEW_COUNT} as views
		from projects p where p.id = ${projectId} and p.shipped_at is not null`);
	return card ?? null;
}

/** the thread's top message, a card that `refreshThread` keeps current */
export function cardMessage(card: Card, requestOrigin: string, { image = true } = {}) {
	const origin = SITE_ORIGIN ?? requestOrigin;
	const by =
		card.example_by === null
			? list(card.authors.map((a) => (a.slackId ? `<@${a.slackId}>` : escapeMrkdwn(a.username))))
			: escapeMrkdwn(card.example_by);
	// a zero-width non-joiner after # keeps Slack from turning a tag into a channel link
	const tags = card.tags.map((tag) => `#\u200c${escapeMrkdwn(tag)}`);
	let subtitle = `by ${by}`;
	for (const [i, tag] of tags.entries()) {
		const next = `${subtitle}${i ? '  ' : '  |  '}${tag}`;
		if (next.length > 150) break;
		subtitle = next;
	}
	const page = `${origin}/projects/${card.public_id}`;
	const imageUrl = card.thumbnail_key && new URL(objectUrl(slackImageKey(card.thumbnail_key)), origin).href;
	const stats = `:heart: ${card.likes}   :star: ${card.favorites}   :eyes: ${card.views}`;
	const lead = card.example_by === null ? `${by} just shipped a new explorable!` : "Here's an example explorable!";
	return {
		// the notification text is read as mrkdwn too, so a title can't ping a channel or forge a link
		text: `${escapeMrkdwn(card.title)} by ${escapeMrkdwn(card.example_by ?? card.authors.map((a) => a.username).join(', '))}`,
		unfurl_links: false,
		unfurl_media: false,
		blocks: [
			{ type: 'section', text: { type: 'mrkdwn', text: `:explorables-globe: ${lead}` } },
			{
				type: 'card',
				...(image && imageUrl?.startsWith('https://')
					? { hero_image: { type: 'image', image_url: imageUrl, alt_text: clip(card.title, 2000) } }
					: {}),
				title: { type: 'mrkdwn', text: `*${clip(card.title, 148)}*` },
				subtitle: { type: 'mrkdwn', text: subtitle },
				...(card.description.trim() ? { body: { type: 'mrkdwn', text: clip(card.description.trim(), 200) } } : {}),
				subtext: { type: 'mrkdwn', text: stats },
				actions: [
					{ type: 'button', text: { type: 'plain_text', text: 'Open' }, url: page, style: 'primary', action_id: 'open' }
				]
			},
			{
				type: 'context',
				elements: [{ type: 'mrkdwn', text: 'Comment in the thread :thread: and it shows up on the project page.' }]
			}
		]
	};
}

/** sends the card, and again without its picture if Slack couldn't fetch it */
export async function sendCard<T>(method: string, args: Record<string, string>, card: Card, origin: string) {
	try {
		return await slack<T>(method, { ...args, ...cardMessage(card, origin) });
	} catch (error) {
		if (!(error instanceof SlackError && error.code === 'invalid_blocks')) throw error;
		return slack<T>(method, { ...args, ...cardMessage(card, origin, { image: false }) });
	}
}

/** rewrites the thread's card with the project as it is now */
export async function refreshThread(projectId: number, origin: string) {
	if (!commentsConfigured()) return false;
	const card = await loadCard(projectId);
	if (!card?.slack_channel || !card.slack_thread_ts) return false;
	await sendCard('chat.update', { channel: card.slack_channel, ts: card.slack_thread_ts }, card, origin);
	return true;
}

// views come often enough that they wait to ride along with the next update
export const REFRESH = { now: 0, view: 60_000 };
const GAP = 5_000;
const BACKOFF = 30_000;
const threads = new Map<number, { sent: number; due?: number; timer?: ReturnType<typeof setTimeout> }>();

/** refreshes the card after `delay` ms, but never twice within 5 seconds, folding requests together */
export function refreshThreadSoon(projectId: number, origin: string, delay: number) {
	if (!commentsConfigured()) return;
	const thread = threads.get(projectId) ?? { sent: 0 };
	threads.set(projectId, thread);
	const due = Math.max(Date.now() + delay, thread.sent + GAP);
	if (thread.due !== undefined && thread.due <= due) return;
	clearTimeout(thread.timer);
	thread.due = due;
	thread.timer = setTimeout(() => {
		const before = thread.sent;
		thread.sent = Date.now();
		thread.due = thread.timer = undefined;
		refreshThread(projectId, origin).then(
			(sent) => {
				if (!sent) thread.sent = before;
			},
			(error) => {
				if (error instanceof SlackError && error.code === 'http_429')
					return refreshThreadSoon(projectId, origin, BACKOFF);
				console.error('updating a comments thread failed', error);
			}
		);
	}, due - Date.now());
	thread.timer.unref();
}
