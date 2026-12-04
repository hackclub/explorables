import type { SlackChannel, SlackDirectory, SlackUser, SlugifyResult } from '../shared/directory';
import type { SlackSlugAttributes } from './formats/slackSlug';

const PERMALINK = /^https?:\/\/[^/]+\.slack\.com\/archives\/([CGD][A-Z0-9]+)\/p(\d{10})(\d{6})(?:\?(.*))?$/;

/** channel, message ts and thread ts of a slack message permalink */
export function parseMessagePermalink(url: string): { channelId: string; ts: string; threadTs?: string } | null {
	const match = PERMALINK.exec(url.trim());
	if (!match) return null;
	const ts = `${match[2]}.${match[3]}`;
	const threadTs = new URLSearchParams(match[4] ?? '').get('thread_ts') ?? undefined;
	return { channelId: match[1], ts, threadTs: threadTs !== ts ? threadTs : undefined };
}

/** approximates chat.slugifyUrl's display_url: no scheme, www, login or port, `#…` for fragments, `…` for long or encoded paths */
export function approximateDisplayUrl(url: string): string {
	let parsed: URL;
	try {
		parsed = new URL(url);
	} catch {
		return url;
	}
	const host = parsed.hostname.replace(/^www\./, '');
	let segments = parsed.pathname.split('/').filter(Boolean);
	if (segments.some((s) => /%[0-9a-f]{2}/i.test(s))) segments = ['…'];
	else if (segments.length > 4) segments = [segments[0], segments[1], '…', segments[segments.length - 1]];
	const path = segments.map((s) => (s.length > 40 ? `${s.slice(0, 12)}…` : s)).join('/');
	let display = path ? `${host}/${path}` : host;
	if (parsed.search) display += `${path ? '' : '/'}${parsed.search}`;
	if (parsed.hash) display += '#…';
	return display;
}

/** resolves a directory lookup that may still be loading, or undefined after `timeout` ms */
function waitFor<T>(directory: SlackDirectory, get: () => T | undefined, timeout = 4000): Promise<T | undefined> {
	const now = get();
	if (now !== undefined || !directory.subscribe) return Promise.resolve(now);
	const subscribe = directory.subscribe;
	return new Promise((resolve) => {
		const done = (value: T | undefined) => {
			unsubscribe();
			clearTimeout(timer);
			resolve(value);
		};
		const unsubscribe = subscribe(() => {
			const value = get();
			if (value !== undefined) done(value);
		});
		const timer = setTimeout(() => done(undefined), timeout);
	});
}

/** the plain-text label of slack's message slug resolver */
export function messageSlugLabel(
	channel: SlackChannel | undefined,
	author: SlackUser | undefined,
	currentUserId?: string
): string {
	if (!channel) return 'Private message';
	const authorName = author?.name ?? 'Message';
	if (channel.isIm) return author?.id === currentUserId ? `${authorName} with ${channel.name}` : authorName;
	if (channel.isMpim) return `${authorName} with ${channel.name}`;
	return `${authorName} in #${channel.name}`;
}

async function messageSlug(
	url: string,
	channelId: string,
	ts: string,
	threadTs: string | undefined,
	authorId: string | undefined,
	directory: SlackDirectory,
	currentUserId?: string
): Promise<SlackSlugAttributes | null> {
	const channel = await waitFor(directory, () => directory.getChannel(channelId));
	if (!channel) return null;
	const author = authorId ? await waitFor(directory, () => directory.getUser(authorId)) : undefined;
	const tertiaryObjectId = threadTs && threadTs !== ts ? threadTs : undefined;
	return {
		id: ts,
		label: messageSlugLabel(channel, author, currentUserId),
		type: 'message',
		url,
		authorId,
		secondaryObjectId: channelId,
		tertiaryObjectId
	};
}

function linkSlug(url: string, displayUrl: string | undefined): SlackSlugAttributes | null {
	// slack only slugs links whose display url differs
	if (!displayUrl || displayUrl === url) return null;
	return { id: url, url, label: displayUrl, type: 'link' };
}

/** slack's processSlugs resolution: chat.slugifyUrl through the directory when it can, else locally */
export async function resolveSlugs(
	urls: string[],
	directory: SlackDirectory,
	currentUserId?: string
): Promise<Map<string, SlackSlugAttributes>> {
	const slugs = new Map<string, SlackSlugAttributes>();
	let results: Record<string, SlugifyResult> | undefined;
	if (directory.slugifyUrls) results = await directory.slugifyUrls(urls.slice(0, 10)).catch(() => undefined);
	await Promise.all(
		urls.map(async (url) => {
			let slug: SlackSlugAttributes | null = null;
			const result = results?.[url];
			if (results) {
				if (result?.slug_type === 'message' && result.channel_id && result.ts)
					slug = await messageSlug(
						url,
						result.channel_id,
						result.ts,
						result.thread_ts,
						result.author_id,
						directory,
						currentUserId
					);
				else if (result?.slug_type === 'link') slug = linkSlug(url, result.display_url);
			} else {
				const permalink = parseMessagePermalink(url);
				if (permalink) {
					const message = await directory
						.getMessage?.(permalink.channelId, permalink.ts, permalink.threadTs)
						.catch(() => undefined);
					slug = await messageSlug(
						url,
						permalink.channelId,
						permalink.ts,
						permalink.threadTs,
						message?.user,
						directory,
						currentUserId
					);
				} else slug = linkSlug(url, approximateDisplayUrl(url));
			}
			if (slug) slugs.set(url, slug);
		})
	);
	return slugs;
}
