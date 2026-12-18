import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import {
	SLACK_API_URL,
	SLACK_BOT_TOKEN,
	SLACK_CLIENT_ID,
	SLACK_CLIENT_SECRET,
	SLACK_COMMENTS_CHANNEL,
	SLACK_SESSION_COOKIE,
	SLACK_SESSION_TOKEN,
	SLACK_SIGNING_SECRET
} from '$app/env/private';

export const commentsConfigured = () => Boolean(SLACK_BOT_TOKEN && SLACK_COMMENTS_CHANNEL);
export const connectConfigured = () => Boolean(SLACK_BOT_TOKEN && SLACK_CLIENT_ID && SLACK_CLIENT_SECRET);
export const SLACK_CONNECT_COOKIE = 'slack_connect';

export class SlackError extends Error {
	constructor(
		readonly method: string,
		readonly code: string
	) {
		super(`${method}: ${code}`);
	}
}

type Args = Record<string, string | number | boolean | object | undefined>;

/** calls a Web API method, form-encoded since read methods don't take JSON (throws SlackError unless ok) */
export async function slack<T = Record<string, unknown>>(
	method: string,
	args: Args = {},
	token: string | undefined = SLACK_BOT_TOKEN,
	headers: Record<string, string> = {}
): Promise<T & { ok: true }> {
	const body = new URLSearchParams();
	for (const [key, value] of Object.entries(args)) {
		if (value !== undefined) body.set(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
	}
	const response = await fetch(`${SLACK_API_URL}/api/${method}`, {
		method: 'POST',
		headers: token ? { ...headers, authorization: `Bearer ${token}` } : headers,
		body,
		signal: AbortSignal.timeout(10_000)
	});
	if (!response.ok) throw new SlackError(method, `http_${response.status}`);
	const result = await response.json();
	if (!result.ok) throw new SlackError(method, String(result.error ?? 'unknown_error'));
	return result;
}

// https://api.slack.com/authentication/verifying-requests-from-slack
export function verifySlackRequest(headers: Headers, body: string): boolean {
	const timestamp = Number(headers.get('x-slack-request-timestamp'));
	const signature = headers.get('x-slack-signature') ?? '';
	if (!SLACK_SIGNING_SECRET || !timestamp || Math.abs(Date.now() / 1000 - timestamp) > 300) return false;
	const expected = `v0=${createHmac('sha256', SLACK_SIGNING_SECRET).update(`v0:${timestamp}:${body}`).digest('hex')}`;
	return signature.length === expected.length && timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

// rotating the client secret signs everyone out of Slack, which is what a leak calls for anyway
const tokenKey = () => createHash('sha256').update(`slack-token:${SLACK_CLIENT_SECRET}`).digest();

export function sealToken(token: string): string {
	const iv = randomBytes(12);
	const cipher = createCipheriv('aes-256-gcm', tokenKey(), iv);
	const sealed = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
	return Buffer.concat([iv, cipher.getAuthTag(), sealed]).toString('base64');
}

export function openToken(sealed: string): string | null {
	try {
		const bytes = Buffer.from(sealed, 'base64');
		const decipher = createDecipheriv('aes-256-gcm', tokenKey(), bytes.subarray(0, 12));
		decipher.setAuthTag(bytes.subarray(12, 28));
		return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8');
	} catch {
		return null;
	}
}

/** adds someone to a channel, logging what fails instead of throwing */
export async function addToChannel(channel: string | undefined, slackId: string | null) {
	if (!SLACK_BOT_TOKEN || !channel || !slackId) return;
	await slack('conversations.invite', { channel, users: slackId }).catch((error) => {
		if (error instanceof SlackError && error.code === 'already_in_channel') return;
		console.error(`adding ${slackId} to ${channel} failed`, error);
	});
}

let team: Promise<string> | null = null;
/** the workspace the bot is in, which connected accounts must belong to */
export function slackTeamId(): Promise<string> {
	team ??= slack<{ team_id: string }>('auth.test').then(
		(r) => r.team_id,
		(error) => {
			team = null;
			throw error;
		}
	);
	return team;
}

export async function slackAuthorizeUrl(redirectUri: string, state: string) {
	const url = new URL('/oauth/v2/authorize', SLACK_API_URL);
	url.searchParams.set('client_id', SLACK_CLIENT_ID ?? '');
	url.searchParams.set('user_scope', 'chat:write,reactions:write');
	url.searchParams.set('redirect_uri', redirectUri);
	url.searchParams.set('state', state);
	url.searchParams.set('team', await slackTeamId());
	return url;
}

export async function finishSlackConnect(code: string, redirectUri: string) {
	const result = await slack<{ team: { id: string }; authed_user: { id: string; access_token?: string } }>(
		'oauth.v2.access',
		{ client_id: SLACK_CLIENT_ID, client_secret: SLACK_CLIENT_SECRET, code, redirect_uri: redirectUri },
		undefined
	);
	if (!result.authed_user.access_token) throw new SlackError('oauth.v2.access', 'no_user_token');
	return { teamId: result.team.id, slackId: result.authed_user.id, token: result.authed_user.access_token };
}

let emoji: { at: number; urls: Promise<Map<string, string>> } | null = null;
/** the workspace's custom emoji with aliases resolved, refreshed hourly */
export function customEmoji(): Promise<Map<string, string>> {
	if (!emoji || Date.now() - emoji.at > 3600_000) {
		const urls = slack<{ emoji: Record<string, string> }>('emoji.list').then(({ emoji: list }) => {
			const resolved = new Map<string, string>();
			for (const [name, value] of Object.entries(list)) {
				const target = value.startsWith('alias:') ? list[value.slice(6)] : value;
				if (target && !target.startsWith('alias:')) resolved.set(name, target);
			}
			return resolved;
		});
		emoji = { at: Date.now(), urls };
		urls.catch((error) => {
			console.error('listing custom emoji failed', error);
			emoji = null;
		});
	}
	return emoji.urls;
}

let channels: { at: number; names: Promise<Map<string, string>> } | null = null;
let lastChannels: Map<string, string> | null = null;
/** the workspace's public channels by id, refreshed hourly (listing them all takes seconds, so the old list answers meanwhile) */
export function publicChannels(): Promise<Map<string, string>> {
	if (!channels || Date.now() - channels.at > 3600_000) {
		const names = (async () => {
			const found = new Map<string, string>();
			let cursor: string | undefined;
			do {
				const page: { channels: { id: string; name: string }[]; response_metadata?: { next_cursor?: string } } =
					await slack('conversations.list', { types: 'public_channel', exclude_archived: true, limit: 1000, cursor });
				for (const channel of page.channels) found.set(channel.id, channel.name);
				cursor = page.response_metadata?.next_cursor || undefined;
			} while (cursor);
			lastChannels = found;
			return found;
		})();
		channels = { at: Date.now(), names };
		names.catch((error) => {
			console.error('listing public channels failed', error);
			channels = null;
		});
	}
	return lastChannels ? Promise.resolve(lastChannels) : channels.names;
}

type Slug = {
	slug_type: string;
	display_url?: string;
	ts?: string;
	channel_id?: string;
	thread_ts?: string;
	author_id?: string;
	message?: { thread_ts?: string };
};

/** chat.slugifyUrl for up to 10 pasted urls, keeping only what the composer reads (empty without a session) */
export async function slugifyUrls(urls: string[]) {
	if (!SLACK_SESSION_TOKEN || !SLACK_SESSION_COOKIE || !urls.length) return {};
	const { slugs } = await slack<{ slugs?: Record<string, Slug> }>(
		'chat.slugifyUrl',
		{ token: SLACK_SESSION_TOKEN, urls: urls.slice(0, 10), reason: 'link-paste-slugify' },
		undefined,
		{ cookie: `d=${encodeURIComponent(decodeURIComponent(SLACK_SESSION_COOKIE))}` }
	);
	return Object.fromEntries(
		Object.entries(slugs ?? {}).map(([url, s]) => [
			url,
			{
				slug_type: s.slug_type,
				display_url: s.display_url,
				ts: s.ts,
				channel_id: s.channel_id,
				thread_ts: s.thread_ts ?? s.message?.thread_ts,
				author_id: s.author_id
			}
		])
	);
}
