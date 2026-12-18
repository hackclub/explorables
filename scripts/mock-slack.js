import { createHmac, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

// a 1x1 png, for avatars
const PIXEL = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
	'base64'
);

export const MOCK_SLACK = {
	botToken: 'xoxb-mock',
	clientId: 'mock-slack',
	clientSecret: 'mock-slack-secret',
	signingSecret: 'mock-signing-secret',
	team: 'TMOCK',
	botUser: 'UMOCKBOT'
};

/** a fake Slack Web API, OAuth page and Events API sender (`eventsUrl` gets signed events for every change) */
export async function startMockSlack(port, { eventsUrl } = {}) {
	const origin = `http://localhost:${port}`;
	let messages = [];
	let members = new Map(); // channel -> Set of user ids
	let calls = [];
	let outage = false;
	let invites = true;
	let lastTs = Math.floor(Date.now() / 1000);
	const codes = new Map();
	const names = new Map();
	const created = new Map(); // slack id -> { created_at, precision }, for the Argus stand-in

	const nextTs = () => `${++lastTs}.000100`;
	const json = (res, status, body) => {
		res.writeHead(status, { 'content-type': 'application/json' });
		res.end(JSON.stringify(body));
	};
	const readBody = (req) =>
		new Promise((resolve) => {
			let data = '';
			req.on('data', (chunk) => {
				data += chunk;
			});
			req.on('end', () => resolve(new URLSearchParams(data)));
		});
	const parse = (value) => (value ? JSON.parse(value) : undefined);
	const strip = ({ channel, ...message }) => message;

	function emit(event) {
		if (!eventsUrl) return;
		const body = JSON.stringify({
			type: 'event_callback',
			team_id: MOCK_SLACK.team,
			event: { type: 'message', ...event }
		});
		const timestamp = Math.floor(Date.now() / 1000);
		const signature = `v0=${createHmac('sha256', MOCK_SLACK.signingSecret).update(`v0:${timestamp}:${body}`).digest('hex')}`;
		setTimeout(() => {
			fetch(eventsUrl, {
				method: 'POST',
				headers: {
					'content-type': 'application/json',
					'x-slack-request-timestamp': String(timestamp),
					'x-slack-signature': signature
				},
				body
			}).catch(() => {});
		}, 50);
	}

	function post({ channel, thread_ts, text, blocks }, user, bot) {
		const message = {
			type: 'message',
			channel,
			ts: nextTs(),
			user,
			text: text ?? '',
			...(blocks ? { blocks } : {}),
			...(thread_ts ? { thread_ts } : {}),
			...(bot ? { bot_id: 'BMOCK' } : {})
		};
		messages.push(message);
		emit({ ...message });
		return message;
	}

	function react(args, user, bot, on) {
		const channel = args.get('channel');
		const message = messages.find((m) => m.channel === channel && m.ts === args.get('timestamp'));
		if (!message) return { error: 'message_not_found' };
		if (!bot && !members.get(channel)?.has(user)) return { error: 'not_in_channel' };
		const name = args.get('name');
		const reactions = message.reactions ?? [];
		const found = reactions.find((r) => r.name === name);
		if (on && found?.users.includes(user)) return { error: 'already_reacted' };
		if (!on && !found?.users.includes(user)) return { error: 'no_reaction' };
		if (on && found) Object.assign(found, { users: [...found.users, user], count: found.count + 1 });
		else if (on) reactions.push({ name, users: [user], count: 1 });
		else Object.assign(found, { users: found.users.filter((u) => u !== user), count: found.count - 1 });
		message.reactions = reactions.filter((r) => r.count > 0);
		if (!message.reactions.length) delete message.reactions;
		emit({
			type: on ? 'reaction_added' : 'reaction_removed',
			user,
			reaction: name,
			item: { type: 'message', channel, ts: message.ts }
		});
		return {};
	}

	const methods = {
		'auth.test': (_, user) => ({ team_id: MOCK_SLACK.team, user_id: user }),
		'auth.revoke': () => ({ revoked: true }),
		'emoji.list': () => ({
			emoji: {
				partyparrot: 'https://a.slack-edge.com/production-standard-emoji-assets/16.0/apple-large/1f99c.png',
				parrot: 'alias:partyparrot'
			}
		}),
		'users.info': (args) => ({
			user: {
				id: args.get('user'),
				name: 'mock',
				profile: {
					display_name: names.get(args.get('user')) ?? `slacker-${args.get('user').toLowerCase()}`,
					image_72: `${origin}/mock/avatars/${args.get('user')}.png`
				}
			}
		}),
		'conversations.invite': (args) => {
			if (!invites) return { error: 'missing_scope' };
			const channel = args.get('channel');
			const users = args.get('users').split(',');
			if (users.every((user) => members.get(channel)?.has(user))) return { error: 'already_in_channel' };
			members.set(channel, new Set([...(members.get(channel) ?? []), ...users]));
			return { channel: { id: channel } };
		},
		'conversations.replies': (args) => {
			const thread = messages.filter(
				(m) => m.channel === args.get('channel') && (m.ts === args.get('ts') || m.thread_ts === args.get('ts'))
			);
			if (!thread.length) return { error: 'thread_not_found' };
			return { messages: thread.map(strip), has_more: false, response_metadata: { next_cursor: '' } };
		},
		'chat.postMessage': (args, user, bot) => {
			const channel = args.get('channel');
			if (!bot && !members.get(channel)?.has(user)) return { error: 'not_in_channel' };
			const message = post(
				{ channel, thread_ts: args.get('thread_ts'), text: args.get('text'), blocks: parse(args.get('blocks')) },
				user,
				bot
			);
			return { channel, ts: message.ts, message: strip(message) };
		},
		'reactions.add': (args, user, bot) => react(args, user, bot, true),
		'reactions.remove': (args, user, bot) => react(args, user, bot, false),
		'chat.update': (args, user) => {
			const message = messages.find((m) => m.channel === args.get('channel') && m.ts === args.get('ts'));
			if (!message) return { error: 'message_not_found' };
			if (message.user !== user) return { error: 'cant_update_message' };
			const previous = { ...message };
			Object.assign(message, {
				text: args.get('text') ?? message.text,
				blocks: parse(args.get('blocks')) ?? message.blocks,
				edited: { user, ts: nextTs() }
			});
			emit({
				subtype: 'message_changed',
				channel: message.channel,
				message: strip(message),
				previous_message: strip(previous)
			});
			return { channel: message.channel, ts: message.ts, text: message.text, message: strip(message) };
		},
		'chat.delete': (args, user) => {
			const message = messages.find((m) => m.channel === args.get('channel') && m.ts === args.get('ts'));
			if (!message) return { error: 'message_not_found' };
			if (message.user !== user) return { error: 'cant_delete_message' };
			messages = messages.filter((m) => m !== message);
			emit({
				subtype: 'message_deleted',
				channel: message.channel,
				deleted_ts: message.ts,
				previous_message: strip(message)
			});
			return { channel: message.channel, ts: message.ts };
		},
		'oauth.v2.access': (args) => {
			if (args.get('client_id') !== MOCK_SLACK.clientId || args.get('client_secret') !== MOCK_SLACK.clientSecret) {
				return { error: 'invalid_client_id' };
			}
			const grant = codes.get(args.get('code'));
			codes.delete(args.get('code'));
			if (!grant || grant.redirectUri !== args.get('redirect_uri')) return { error: 'invalid_code' };
			return {
				team: { id: grant.team },
				authed_user: {
					id: grant.user,
					scope: 'chat:write',
					access_token: `xoxp-mock-${grant.user}`,
					token_type: 'user'
				}
			};
		}
	};

	const escapeHtml = (value) => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

	const server = createServer(async (req, res) => {
		const url = new URL(req.url, origin);

		if (url.pathname.startsWith('/api/') && req.method === 'POST') {
			const method = url.pathname.slice(5);
			const args = await readBody(req);
			const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1] ?? args.get('token');
			const bot = token === MOCK_SLACK.botToken;
			const user = bot ? MOCK_SLACK.botUser : token?.match(/^xoxp-mock-(.+)$/)?.[1];
			calls.push({ method, user, bot, args: Object.fromEntries(args) });
			if (outage) return json(res, 503, { ok: false, error: 'service_unavailable' });
			if (!methods[method]) return json(res, 200, { ok: false, error: 'unknown_method' });
			if (method !== 'oauth.v2.access' && !user) return json(res, 200, { ok: false, error: 'invalid_auth' });
			const result = methods[method](args, user, bot);
			return json(res, 200, result.error ? { ok: false, ...result } : { ok: true, ...result });
		}

		if (url.pathname === '/oauth/v2/authorize') {
			const p = url.searchParams;
			if (p.get('client_id') !== MOCK_SLACK.clientId) return json(res, 400, { error: 'invalid_client_id' });
			const back = new URL(p.get('redirect_uri'));
			if (p.get('state')) back.searchParams.set('state', p.get('state'));
			if (p.get('deny') === '1') {
				back.searchParams.set('error', 'access_denied');
			} else if (p.get('slack_user')) {
				const code = randomBytes(12).toString('hex');
				codes.set(code, {
					user: p.get('slack_user').toUpperCase(),
					team: p.get('as_team') || MOCK_SLACK.team,
					redirectUri: p.get('redirect_uri')
				});
				back.searchParams.set('code', code);
			} else {
				const hidden = [...p]
					.map(([k, v]) => `<input type="hidden" name="${escapeHtml(k)}" value="${escapeHtml(v)}">`)
					.join('');
				res.writeHead(200, { 'content-type': 'text/html' });
				return res.end(`<!doctype html><title>Mock Slack</title><h1>Mock Slack</h1>
<form method="get" action="authorize">${hidden}<label>Connect as Slack ID <input name="slack_user" required></label> <button>Allow</button></form>
<p><a href="authorize?${escapeHtml(p.toString())}&amp;deny=1">Cancel</a></p>`);
			}
			res.writeHead(302, { location: back.toString() });
			return res.end();
		}

		// a page to reply in threads as anyone, for trying the sync by hand
		if (url.pathname === '/' && req.method === 'GET') {
			const threads = messages.filter((m) => !m.thread_ts);
			res.writeHead(200, { 'content-type': 'text/html' });
			return res.end(
				`<!doctype html><title>Mock Slack</title><h1>Mock Slack</h1>${threads
					.map(
						(t) =>
							`<section><p><b>${escapeHtml(t.text)}</b></p><ul>${messages
								.filter((m) => m.thread_ts === t.ts)
								.map((m) => `<li>${escapeHtml(m.user)}: ${escapeHtml(m.text)}</li>`)
								.join(
									''
								)}</ul><form method="post" action="/mock/reply"><input type="hidden" name="channel" value="${escapeHtml(t.channel)}"><input type="hidden" name="thread_ts" value="${t.ts}"><input name="user" value="UMOCKFRIEND" size="12"> <input name="text" required> <button>Reply</button></form></section>`
					)
					.join('')}`
			);
		}

		if (url.pathname === '/mock/reply' && req.method === 'POST') {
			const args = await readBody(req);
			post(
				{ channel: args.get('channel'), thread_ts: args.get('thread_ts'), text: args.get('text') },
				args.get('user')
			);
			res.writeHead(303, { location: '/' });
			return res.end();
		}
		if (url.pathname === '/mock/reset' && req.method === 'POST') {
			messages = [];
			members = new Map();
			calls = [];
			outage = false;
			invites = true;
			names.clear();
			created.clear();
			return json(res, 200, { ok: true });
		}
		if (url.pathname === '/mock/outage' && req.method === 'POST') {
			outage = url.searchParams.get('on') === '1';
			return json(res, 200, { ok: true });
		}
		if (url.pathname === '/mock/invites' && req.method === 'POST') {
			invites = url.searchParams.get('on') === '1';
			return json(res, 200, { ok: true });
		}
		const argus = url.pathname.match(/^\/argus\/api\/v1\/accounts\/([^/]+)\/created$/);
		if (argus) {
			if (req.headers.authorization !== 'Bearer argus_mock_key') return json(res, 401, { error: 'unknown key' });
			const found = created.get(argus[1]);
			return found ? json(res, 200, { id: argus[1], ...found }) : json(res, 404, { error: 'not found' });
		}
		if (url.pathname === '/mock/created' && req.method === 'POST') {
			created.set(url.searchParams.get('user'), {
				created_at: url.searchParams.get('at'),
				precision: url.searchParams.get('precision') ?? 'exact'
			});
			return json(res, 200, { ok: true });
		}
		if (url.pathname === '/mock/name' && req.method === 'POST') {
			names.set(url.searchParams.get('user'), url.searchParams.get('name'));
			return json(res, 200, { ok: true });
		}
		if (url.pathname.startsWith('/mock/avatars/')) {
			res.writeHead(200, { 'content-type': 'image/png' });
			return res.end(PIXEL);
		}
		if (url.pathname === '/mock/calls') return json(res, 200, calls);
		if (url.pathname === '/mock/messages') return json(res, 200, messages);

		json(res, 404, { error: 'not_found' });
	});

	await new Promise((resolve, reject) => {
		server.once('error', reject);
		server.listen(port, resolve);
	});
	return {
		url: origin,
		close: () =>
			new Promise((resolve) => {
				server.close(resolve);
				server.closeAllConnections();
			})
	};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const port = Number(process.env.MOCK_SLACK_PORT ?? 4410);
	const { url } = await startMockSlack(port, { eventsUrl: process.env.MOCK_SLACK_EVENTS_URL });
	console.log(`mock Slack on ${url}`);
}
