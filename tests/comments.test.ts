import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, test } from 'vitest';
import { MOCK_SLACK } from '../scripts/mock-slack.js';
import { db } from '../src/lib/server/db/index.ts';
import { prizeClaims } from '../src/lib/server/db/schema.ts';
import { Browser, PORTS } from './helpers/browser.ts';
import {
	allProjects,
	createProject,
	createUser,
	dropWelcomeDraft,
	findProject,
	findShips,
	makePioneer
} from './helpers/db.ts';

const SLACK = `http://localhost:${PORTS.slack}`;
const CHANNEL = 'CTESTCOMMENTS';
const THREAD = '1796000000.000100';
const PNG = new Blob(
	[
		Buffer.from(
			'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
			'base64'
		)
	],
	{ type: 'image/png' }
);
const FIELDS = {
	title: 'Why is toast brown?',
	play_url: 'https://ada.github.io/toast/',
	source_url: 'https://github.com/ada/toast',
	description: 'Maillard!',
	inspiration: 'I burnt some toast.'
};

const DECLARED = { hours_spent: '6', ai_declaration: 'Copilot for the CSS.' };
type Call = { method: string; user: string; bot: boolean; args: Record<string, string> };
const slackCalls = async (method: string): Promise<Call[]> =>
	(await (await fetch(`${SLACK}/mock/calls`)).json()).filter((call: Call) => call.method === method);
const rich = (text: string) => [
	{ type: 'rich_text', elements: [{ type: 'rich_text_section', elements: [{ type: 'text', text }] }] }
];

beforeEach(async () => {
	await fetch(`${SLACK}/mock/reset`, { method: 'POST' });
});

async function explorer(username: string, slackId: string) {
	const browser = new Browser();
	await browser.logIn({ email: `${username}@example.com`, slackId });
	await browser.post('/welcome', { username, talk_about: 'knots' });
	await dropWelcomeDraft(username);
	await makePioneer(username);
	return browser;
}

async function connectSlack(browser: Browser, slackId: string) {
	const start = await browser.post('/slack/connect', { next: '/settings' });
	const authorize = new URL(start.headers.get('location') ?? '');
	authorize.searchParams.set('slack_user', slackId);
	const back = await fetch(authorize, { redirect: 'manual' });
	return browser.get(back.headers.get('location') ?? '');
}

function slackEvent(
	event: Record<string, unknown>,
	{ secret = MOCK_SLACK.signingSecret, timestamp = Math.floor(Date.now() / 1000), type = 'event_callback' } = {}
) {
	const body = JSON.stringify(
		type === 'event_callback' ? { type, event: { type: 'message', ...event } } : { type, ...event }
	);
	const signature = `v0=${createHmac('sha256', secret).update(`v0:${timestamp}:${body}`).digest('hex')}`;
	return new Browser().request('/slack/events', {
		method: 'POST',
		body,
		headers: {
			'content-type': 'application/json',
			'x-slack-request-timestamp': String(timestamp),
			'x-slack-signature': signature
		}
	});
}

const threaded = async () => {
	const owner = await createUser('heidi', { slackId: 'UHEIDI' });
	return createProject(owner.id, { slackChannel: CHANNEL, slackThreadTs: THREAD });
};

async function shipDraft(browser: Browser, path: string) {
	for (const field of ['play_url', 'source_url', 'description', 'inspiration'] as const) {
		expect((await browser.post(`${path}?/edit`, { field, [field]: FIELDS[field] })).status).toBe(200);
	}
	expect((await browser.postFiles(`${path}?/edit`, { field: 'thumbnail', thumbnail: PNG })).status).toBe(200);
	expect((await browser.post(`${path}?/ship`, DECLARED)).status).toBe(200);
	expect(await slackCalls('chat.postMessage')).toEqual([]);
	const admin = new Browser();
	await admin.logInAsAdmin();
	await admin.post(`${path}?/review`, {
		decision: 'approved',
		hours: '1',
		tokens: '1',
		technical_features: 'A slider',
		justification: 'Hackatime'
	});
}

describe('sending back', () => {
	test('each author gets a Slack DM with the reason', async () => {
		const browser = await explorer('ada', 'UADA');
		const path = (await browser.post('/projects/new', { title: FIELDS.title })).location ?? '';
		for (const field of ['play_url', 'source_url', 'description', 'inspiration'] as const) {
			await browser.post(`${path}?/edit`, { field, [field]: FIELDS[field] });
		}
		await browser.postFiles(`${path}?/edit`, { field: 'thumbnail', thumbnail: PNG });
		await browser.post(`${path}?/ship`, DECLARED);
		const admin = new Browser();
		await admin.logInAsAdmin();
		await admin.post(`${path}?/review`, {
			decision: 'sent_back',
			reason: 'Write the text <yourself>.\nThen ship again.'
		});
		const [dm] = await slackCalls('chat.postMessage');
		expect(dm.args.channel).toBe('UADA');
		expect(dm.args.text).toContain('>Write the text &lt;yourself&gt;.\n>Then ship again.\n\nMake your changes');
		expect(dm.args.text).toContain(path);

		expect((await browser.post(`${path}?/undoSendBack`, {})).status).toBe(403);
		expect((await admin.get(`${path}?review=true`)).texts('.review-undo')).toEqual(['Undo']);
		await admin.post(`${path}?review=true&/undoSendBack`, {});
		const [deleted] = await slackCalls('chat.delete');
		expect(deleted).toMatchObject({ bot: true, args: { channel: 'UADA' } });
		expect(
			(await (await fetch(`${SLACK}/mock/messages`)).json()).filter((m: { channel: string }) => m.channel === 'UADA')
		).toEqual([]);
		const [ship] = await findShips((await allProjects())[0].id);
		expect(ship).toMatchObject({ decision: null, reason: null, reviewedAt: null, sentBackDms: null });
		expect((await browser.get(path)).texts('.draft-status strong')).toEqual(['Shipped!']);
		expect((await admin.post(`${path}?review=true&/undoSendBack`, {})).status).toBe(400);

		await admin.post(`${path}?/review`, { decision: 'sent_back', reason: 'Again.' });
		await browser.post(`${path}?/ship`, DECLARED);
		expect((await admin.post(`${path}?review=true&/undoSendBack`, {})).status).toBe(400);
	});
});

describe('undoing an approval', () => {
	test('it goes back in review, without its tokens or Slack thread', async () => {
		const browser = await explorer('ada', 'UADA');
		const path = (await browser.post('/projects/new', { title: FIELDS.title })).location ?? '';
		await shipDraft(browser, path);
		const [project] = await allProjects();
		expect(project.slackThreadTs).not.toBeNull();
		const admin = new Browser();
		await admin.logInAsAdmin();
		expect((await browser.post(`${path}?/undoApproval`, {})).status).toBe(403);
		expect((await admin.get(`${path}?review=true`)).texts('.review-undo')).toEqual(['Undo']);

		expect((await admin.post(`${path}?review=true&/undoApproval`, {})).status).toBe(200);
		const [ship] = await findShips(project.id);
		expect(ship).toMatchObject({ decision: null, hours: null, tokens: null, justification: null, reviewedAt: null });
		const [undone] = await allProjects();
		expect(undone).toMatchObject({ approvedAt: null, slackThreadTs: null });
		expect((await slackCalls('chat.delete'))[0].args).toMatchObject({ channel: CHANNEL, ts: project.slackThreadTs });
		expect((await admin.post(`${path}?review=true&/undoApproval`, {})).status).toBe(400);
	});

	test('not once the tokens are spent', async () => {
		const browser = await explorer('ada', 'UADA');
		const path = (await browser.post('/projects/new', { title: FIELDS.title })).location ?? '';
		await shipDraft(browser, path);
		const [project] = await allProjects();
		const [ship] = await findShips(project.id);
		await db.insert(prizeClaims).values({
			userId: ship.shippedBy ?? '',
			prize: 'stickers',
			quantity: 1,
			tokens: 1,
			shipName: 'Ada',
			addressLine1: '1 Main St',
			city: 'Shelburne',
			state: 'VT',
			postalCode: '05482',
			country: 'US',
			phone: ''
		});
		const admin = new Browser();
		await admin.logInAsAdmin();
		expect((await admin.post(`${path}?review=true&/undoApproval`, {})).status).toBe(400);
		expect((await findShips(project.id))[0].decision).toBe('approved');
	});
});

describe('comments', () => {
	test('approving a ship posts the thread, and drafts and waiting ships get none', async () => {
		const browser = await explorer('ada', 'UADA');
		const path = (await browser.post('/projects/new', { title: FIELDS.title })).location ?? '';
		expect(await slackCalls('chat.postMessage')).toEqual([]);
		expect((await browser.get(path)).all('.explorables-comments')).toHaveLength(0);
		expect((await browser.get(`${path}/comments`)).status).toBe(404);

		await shipDraft(browser, path);
		const [post] = await slackCalls('chat.postMessage');
		expect(post).toMatchObject({ bot: true, args: { channel: CHANNEL } });
		expect(post.args.text).toBe('Why is toast brown? by ada');
		const [lead, card] = JSON.parse(post.args.blocks);
		expect(lead.text.text).toBe(':explorables-globe: <@UADA> just shipped a new explorable!');
		expect(card).toMatchObject({
			type: 'card',
			title: { text: '*Why is toast brown?*' },
			subtitle: { text: 'by <@UADA>' },
			subtext: { text: ':heart: 0   :star: 0   :eyes: 0' },
			actions: [{ text: { text: 'Open' }, url: `http://localhost:${PORTS.app}${path}` }]
		});
		expect(card.hero_image).toBeUndefined();
		const [project] = await allProjects();
		expect([project.slackChannel, project.slackThreadTs, project.slackError]).toEqual([
			CHANNEL,
			expect.stringMatching(/^\d+\.\d+$/),
			null
		]);
		expect((await new Browser().get(path)).texts('.explorables-comments h2')).toEqual(['CommentsOpen in Slack']);
	});

	test('the card follows likes at once and edits within 5 seconds', { timeout: 15_000 }, async () => {
		const browser = await explorer('ada', 'UADA');
		const path = (await browser.post('/projects/new', { title: FIELDS.title })).location ?? '';
		await shipDraft(browser, path);
		const lastCard = async () => {
			const updates = await slackCalls('chat.update');
			return updates.length ? JSON.parse(updates[updates.length - 1].args.blocks)[1] : undefined;
		};
		const until = async (done: (card: Record<string, { text: string }>) => boolean, ms: number) => {
			for (const start = Date.now(); Date.now() - start < ms; ) {
				const card = await lastCard();
				if (card && done(card)) return card;
				await new Promise((resolve) => setTimeout(resolve, 100));
			}
			return lastCard();
		};

		const fan = await explorer('bob', 'UBOB');
		await fan.post(`${path}?/like`, { on: 'true' });
		expect((await until((card) => card.subtext.text.startsWith(':heart: 1 '), 1_000))?.subtext.text).toMatch(
			/^:heart: 1 /
		);

		// approved, so only an admin can still edit it
		const admin = new Browser();
		await admin.logInAsAdmin();
		await admin.post('/welcome', { username: 'organizer', talk_about: 'knots' });
		await admin.post(`${path}?/edit`, { field: 'title', title: 'Why is toast <brown>?' });
		await admin.post(`${path}?/edit`, { field: 'tags', tags: 'physics, chemistry' });
		const tag = (name: string) => `#\u200c${name}`;
		expect(await until((card) => card.subtitle.text.includes('chemistry'), 7_000)).toMatchObject({
			title: { text: '*Why is toast &lt;brown&gt;?*' },
			subtitle: { text: `by <@UADA>  |  ${tag('physics')}  ${tag('chemistry')}` }
		});
		// the notification text is mrkdwn too
		const updates = await slackCalls('chat.update');
		expect(updates[updates.length - 1].args.text).toBe('Why is toast &lt;brown&gt;? by ada');
	});

	test("a Slack outage doesn't stop approving, and an admin can post the thread later", async () => {
		const browser = await explorer('ada', 'UADA');
		await fetch(`${SLACK}/mock/outage?on=1`, { method: 'POST' });
		const path = (await browser.post('/projects/new', { title: FIELDS.title })).location ?? '';
		await shipDraft(browser, path);
		const [project] = await allProjects();
		expect(project.approvedAt).not.toBeNull();
		expect([project.slackThreadTs, project.slackError]).toEqual([null, 'chat.postMessage: http_503']);
		expect((await browser.get(`/projects/${project.publicId}`)).all('.explorables-comments')).toHaveLength(0);

		await fetch(`${SLACK}/mock/outage?on=0`, { method: 'POST' });
		expect((await browser.post(`/projects/${project.publicId}?/postThread`)).status).toBe(403);
		const admin = new Browser();
		await admin.logInAsAdmin();
		await admin.post(`/projects/${project.publicId}?/postThread`);
		expect(await findProject(project.id)).toMatchObject({ slackChannel: CHANNEL, slackError: null });
	});

	test('posting takes a connected Slack account and posts as you', async () => {
		const project = await threaded();
		const path = `/projects/${project.publicId}/comments`;
		const visitor = new Browser();
		expect(
			(await visitor.get(`/projects/${project.publicId}`)).texts('.explorables-comments .platform-button')
		).toEqual(['Log in to comment']);
		expect((await visitor.postJson(path, { text: 'hi', blocks: rich('hi') })).status).toBe(401);

		const ada = await explorer('ada', 'UADA');
		expect((await ada.get(`/projects/${project.publicId}`)).texts('.explorables-comments button')).toEqual([
			'Connect Slack to comment'
		]);
		expect((await ada.postJson(path, { text: 'hi', blocks: rich('hi') })).status).toBe(401);
		expect((await connectSlack(ada, 'USOMEONE')).status).toBe(400);
		expect((await connectSlack(ada, 'UADA')).location).toBe('/settings');
		const invites = await slackCalls('conversations.invite');
		expect(invites.filter((call) => call.args.channel === CHANNEL)).toMatchObject([{ args: { users: 'UADA' } }]);

		const posted = await ada.postJson(path, { text: 'Love it', blocks: rich('Love it') });
		expect(posted.status).toBe(200);
		const [post] = await slackCalls('chat.postMessage');
		expect(post).toMatchObject({ user: 'UADA', bot: false, args: { channel: CHANNEL, thread_ts: THREAD } });
		const page = await visitor.get(`/projects/${project.publicId}`);
		expect(page.texts('.comment-text')).toEqual(['Love it']);
		expect(page.all('.comment-name').map((a) => a.getAttribute('href'))).toEqual(['/users/ada']);

		const ts = JSON.parse(posted.text).comments[0].ts;
		const bob = await explorer('bob', 'UBOB');
		await connectSlack(bob, 'UBOB');
		expect(
			(await bob.request(path, { method: 'PATCH', body: JSON.stringify({ ts, text: 'mine', blocks: rich('mine') }) }))
				.status
		).toBe(403);
		expect((await ada.postJson(path, { text: '<!channel> look', blocks: rich('look') })).status).toBe(400);

		await ada.request(path, {
			method: 'PATCH',
			body: JSON.stringify({ ts, text: 'Love it!!', blocks: rich('Love it!!') })
		});
		expect((await visitor.get(`/projects/${project.publicId}`)).texts('.comment-text')).toEqual(['Love it!!']);
		await ada.request(path, { method: 'DELETE', body: JSON.stringify({ ts }) });
		expect((await visitor.get(`/projects/${project.publicId}`)).all('.comment')).toHaveLength(0);
	});

	test("a reaction's late echo from Slack can't undo a newer click", async () => {
		const project = await threaded();
		const ada = await explorer('ada', 'UADA');
		await connectSlack(ada, 'UADA');
		const path = `/projects/${project.publicId}/comments`;
		const { comments } = JSON.parse((await ada.postJson(path, { text: 'hi', blocks: rich('hi') })).text);
		const react = (on: boolean) =>
			ada.request(path, { method: 'PUT', body: JSON.stringify({ ts: comments[0].ts, reaction: 'tada', on }) });
		await react(true);
		await react(false);
		const item = { type: 'message', channel: CHANNEL, ts: comments[0].ts };
		await slackEvent({ type: 'reaction_added', user: 'UADA', reaction: 'tada', item });
		expect((await new Browser().get(`/projects/${project.publicId}`)).all('.c-reaction')).toHaveLength(0);
		await slackEvent({ type: 'reaction_added', user: 'UBOB', reaction: 'tada', item });
		expect((await new Browser().get(`/projects/${project.publicId}`)).texts('.c-reaction__count')).toEqual(['1']);
	});

	test("avatars serve the person's Slack picture from here, resized, kept for a day", async () => {
		const avatar = await new Browser().get('/avatars/UADA');
		expect(avatar.status).toBe(200);
		expect(avatar.headers.get('content-type')).toBe('image/webp');
		expect(avatar.headers.get('cache-control')).toBe('public, max-age=86400');
		expect((await new Browser().get('/avatars/UADA')).status).toBe(200);
		expect(await slackCalls('users.info')).toHaveLength(1);
		expect((await new Browser().get('/avatars/nope!')).status).toBe(404);
	});

	test('the comments link to their thread in Slack', async () => {
		const project = await threaded();
		const page = await new Browser().get(`/projects/${project.publicId}`);
		expect(page.all('.comments-slack').map((a) => a.getAttribute('href'))).toEqual([
			`https://hackclub.slack.com/archives/${CHANNEL}/p${THREAD.replace('.', '')}`
		]);
	});

	test('reactions made in Slack show on the comment, live', async () => {
		const project = await threaded();
		const ts = '1796000001.000100';
		await fetch(`${SLACK}/mock/name?user=UFRIEND&name=friend`, { method: 'POST' });
		await slackEvent({ channel: CHANNEL, thread_ts: THREAD, ts, user: 'UFRIEND', text: 'Neat!' });
		const item = { type: 'message', channel: CHANNEL, ts };
		await slackEvent({ type: 'reaction_added', user: 'UFRIEND', reaction: 'tada', item });
		await slackEvent({ type: 'reaction_added', user: 'UHEIDI', reaction: 'tada', item });
		await slackEvent({ type: 'reaction_added', user: 'UFRIEND', reaction: 'eyes', item });
		const page = await new Browser().get(`/projects/${project.publicId}`);
		expect(page.texts('.c-reaction__count')).toEqual(['2', '1']);
		expect(page.all('.c-reaction').map((b) => b.getAttribute('title'))).toEqual([
			'friend and heidi reacted with :tada:',
			'friend reacted with :eyes:'
		]);
		await slackEvent({ type: 'reaction_removed', user: 'UFRIEND', reaction: 'eyes', item });
		expect((await new Browser().get(`/projects/${project.publicId}`)).texts('.c-reaction__count')).toEqual(['2']);
	});

	test('reacting on the site reacts in Slack as you, and takes it back', async () => {
		const project = await threaded();
		const ada = await explorer('ada', 'UADA');
		await connectSlack(ada, 'UADA');
		const path = `/projects/${project.publicId}/comments`;
		const { comments } = JSON.parse((await ada.postJson(path, { text: 'hi', blocks: rich('hi') })).text);
		const react = (reaction: string, on: boolean) =>
			ada.request(path, { method: 'PUT', body: JSON.stringify({ ts: comments[0].ts, reaction, on }) });
		const added = await react('tada', true);
		expect(JSON.parse(added.text).comments[0].reactions).toEqual([{ name: 'tada', users: ['UADA'], count: 1 }]);
		expect(await slackCalls('reactions.add')).toMatchObject([{ user: 'UADA', bot: false, args: { name: 'tada' } }]);
		expect((await react('tada', true)).status).toBe(200);
		expect(JSON.parse((await react('tada', false)).text).comments[0].reactions).toEqual([]);
		expect((await react('<!channel>', true)).status).toBe(400);
		expect((await new Browser().request(path, { method: 'PUT', body: '{}' })).status).toBe(401);
	});

	test('comments can have headings and dividers', async () => {
		const project = await threaded();
		const ada = await explorer('ada', 'UADA');
		await connectSlack(ada, 'UADA');
		const blocks = [
			{ type: 'header', text: { type: 'plain_text', text: 'Big news', emoji: true }, level: 1 },
			{ type: 'divider' },
			...rich('details')
		];
		const path = `/projects/${project.publicId}/comments`;
		expect((await ada.postJson(path, { text: 'Big news details', blocks })).status).toBe(200);
		expect(
			(await ada.postJson(path, { text: 'x', blocks: [{ type: 'image', image_url: 'https://example.com' }] })).status
		).toBe(400);
		const page = await new Browser().get(`/projects/${project.publicId}`);
		expect(page.texts('.comment-text h1')).toEqual(['Big news']);
		expect(page.all('.comment-text .p-divider_block')).toHaveLength(1);
	});

	test("a bot that can't invite people fails the comment but keeps their Slack connected", async () => {
		const project = await threaded();
		const ada = await explorer('ada', 'UADA');
		await fetch(`${SLACK}/mock/invites?on=0`, { method: 'POST' });
		expect((await connectSlack(ada, 'UADA')).location).toBe('/settings');
		const path = `/projects/${project.publicId}/comments`;
		expect((await ada.postJson(path, { text: 'hi', blocks: rich('hi') })).status).not.toBe(200);
		expect((await ada.get(`/projects/${project.publicId}`)).texts('.explorables-comments button')).not.toContain(
			'Connect Slack to comment'
		);

		const invitesTo = async () =>
			(await slackCalls('conversations.invite')).filter((call) => call.args.channel === CHANNEL).length;
		const failed = await invitesTo();
		await fetch(`${SLACK}/mock/invites?on=1`, { method: 'POST' });
		await connectSlack(ada, 'UADA');
		await connectSlack(ada, 'UADA');
		expect(await invitesTo()).toBe(failed + 1);
	});

	test('Slack replies, edits and deletions show on the page, under the account name if there is one', async () => {
		const project = await threaded();
		const page = () => new Browser().get(`/projects/${project.publicId}`);
		const reply = { channel: CHANNEL, thread_ts: THREAD };
		await slackEvent({ ...reply, ts: '1796000001.000100', user: 'UFRIEND', text: 'Neat!' });
		await slackEvent({ ...reply, ts: '1796000002.000100', user: 'UHEIDI', text: 'Thanks', blocks: rich('Thanks') });
		await slackEvent({
			channel: CHANNEL,
			thread_ts: '1795999999.000100',
			ts: '1796000003.000100',
			user: 'UFRIEND',
			text: 'elsewhere'
		});
		expect((await page()).texts('.comment-name')).toEqual(['slacker-ufriend', 'heidi']);
		expect((await page()).texts('.comment-text')).toEqual(['Neat!', 'Thanks']);

		await slackEvent({
			...reply,
			subtype: 'message_changed',
			ts: '1796000004.000100',
			message: {
				...reply,
				ts: '1796000001.000100',
				user: 'UFRIEND',
				text: 'So neat!',
				edited: { ts: '1796000004.000100' }
			}
		});
		expect((await page()).texts('.comment-text')).toEqual(['So neat!', 'Thanks']);

		await slackEvent({
			channel: CHANNEL,
			subtype: 'message_deleted',
			ts: '1796000005.000100',
			deleted_ts: '1796000002.000100',
			previous_message: { ...reply, ts: '1796000002.000100', user: 'UHEIDI', text: 'Thanks' }
		});
		expect((await page()).texts('.comment-text')).toEqual(['So neat!']);
	});

	test('emoji in comments show as Slack images, and unknown names stay text', async () => {
		const project = await threaded();
		const reply = { channel: CHANNEL, thread_ts: THREAD, user: 'UFRIEND' };
		await slackEvent({
			...reply,
			ts: '1796000001.000100',
			text: 'hi :wave::skin-tone-3: :thumbsup: :partyparrot: :not_an_emoji:'
		});
		const emoji = (element: Record<string, unknown>) => ({ type: 'emoji', ...element });
		await slackEvent({
			...reply,
			ts: '1796000002.000100',
			text: 'blocks',
			blocks: [
				{
					type: 'rich_text',
					elements: [
						{
							type: 'rich_text_section',
							elements: [
								emoji({ name: 'heart', unicode: '2764-fe0f' }),
								emoji({ name: 'wave', unicode: '1f44b-1f3fd', skin_tone: 4 }),
								emoji({ name: 'grinning', unicode: '1f600-fe0f' }),
								emoji({ name: 'smile' }),
								{ type: 'text', text: ' ok' }
							]
						}
					]
				}
			]
		});
		const page = await new Browser().get(`/projects/${project.publicId}`);
		const images = page.all('.comment-text img').map((img) => img.getAttribute('src'));
		const standard = (size: string, image: string) =>
			`https://a.slack-edge.com/production-standard-emoji-assets/16.0/apple-${size}/${image}.png`;
		expect(images).toEqual([
			standard('medium', '1f44b-1f3fc'),
			standard('medium', '1f44d'),
			'https://a.slack-edge.com/production-standard-emoji-assets/16.0/apple-large/1f99c.png',
			standard('medium', '2764-fe0f'),
			standard('medium', '1f44b-1f3fd'),
			standard('medium', '1f600'),
			standard('medium', '1f604')
		]);
		expect(page.all('.comment-text img')[0].getAttribute('srcset')).toBe(`${standard('medium', '1f44b-1f3fc@2x')} 2x`);
		expect(page.texts('.comment-text')[0]).toContain(':not_an_emoji:');
	});

	test('a plain-text comment, sent before the editor loads, leaves Slack to format it', async () => {
		const project = await threaded();
		const ada = await explorer('ada', 'UADA');
		await connectSlack(ada, 'UADA');
		const posted = await ada.postJson(`/projects/${project.publicId}/comments`, {
			text: 'nice &lt;3 :wave:',
			blocks: []
		});
		expect(posted.status).toBe(200);
		const [post] = await slackCalls('chat.postMessage');
		expect(post.args).toMatchObject({ text: 'nice &lt;3 :wave:' });
		expect(post.args).not.toHaveProperty('blocks');
	});

	test('a mention of the viewer is highlighted for them alone', async () => {
		const project = await threaded();
		const path = `/projects/${project.publicId}`;
		await slackEvent({
			channel: CHANNEL,
			thread_ts: THREAD,
			ts: '1796000001.000100',
			user: 'UFRIEND',
			text: 'nice <@UADA>'
		});
		const ada = await explorer('ada', 'UADA');
		const highlighted = async (browser: Browser) => (await browser.get(path)).texts('.c-member_slug--mention');
		expect(await highlighted(ada)).toEqual(['@ada']);
		expect(await highlighted(new Browser())).toEqual([]);
		await connectSlack(ada, 'UADA');
		const posted = await ada.postJson(`${path}/comments`, { text: 'thanks', blocks: rich('thanks') });
		expect(JSON.parse(posted.text).comments[0].html).toContain('c-member_slug--mention');
	});

	test('Slack events need a fresh, valid signature', async () => {
		const project = await threaded();
		const event = { channel: CHANNEL, thread_ts: THREAD, ts: '1796000001.000100', user: 'UFRIEND', text: 'sneaky' };
		expect((await slackEvent(event, { secret: 'wrong' })).status).toBe(401);
		expect((await slackEvent(event, { timestamp: Math.floor(Date.now() / 1000) - 600 })).status).toBe(401);
		expect((await new Browser().get(`/projects/${project.publicId}`)).all('.comment')).toHaveLength(0);
		const verify = await slackEvent({ challenge: 'abc' }, { type: 'url_verification' });
		expect(JSON.parse(verify.text)).toEqual({ challenge: 'abc' });
	});

	test('the page hears about new comments as they happen', async () => {
		const project = await threaded();
		const response = await fetch(`http://localhost:${PORTS.app}/projects/${project.publicId}/comments`);
		expect(response.headers.get('content-type')).toBe('text/event-stream');
		const reader = (response.body as ReadableStream<Uint8Array>).getReader();
		const decoder = new TextDecoder();
		let seen = '';
		const until = async (text: string) => {
			while (!seen.includes(text)) seen += decoder.decode((await reader.read()).value);
		};
		await until('"comments":[]');
		await slackEvent({ channel: CHANNEL, thread_ts: THREAD, ts: '1796000001.000100', user: 'UFRIEND', text: 'Live!' });
		await until('Live!');
		await reader.cancel();
		expect(seen).toContain('"name":"slacker-ufriend"');
	});
});
