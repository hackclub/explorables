<script lang="ts">
	import '#lib/slack/styles/tokens.css';
	import '#lib/slack/styles/renderer.css';
	import '#lib/slack/styles/composer.css';
	import '#lib/slack/styles/autocomplete.css';
	import '#lib/slack/styles/emoji-picker.css';
	import '#lib/platform/slack-ui.css';
	import { onMount } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { page } from '$app/state';
	import Avatar from '#lib/platform/Avatar.svelte';
	import CommentReactions from '#lib/platform/CommentReactions.svelte';
	import { reportError } from '#lib/report-error.ts';
	import type { CommentThread } from '#lib/server/comments.ts';
	import type { Reaction } from '#lib/server/db/schema.ts';
	import SlackComposer, { loadComposer } from '#lib/slack/composer/SlackComposer.svelte';
	import type { SlackComposerPayload } from '#lib/slack/composer/types.ts';
	import type { SlackDirectory } from '#lib/slack/shared/directory.ts';
	import SlackDirectoryProvider from '#lib/slack/shared/SlackDirectoryProvider.svelte';
	import type { SlackMessage } from '#lib/slack/shared/types.ts';

	let {
		publicId,
		initial,
		slack
	}: {
		publicId: string;
		initial: CommentThread;
		slack: { canConnect: boolean; connected: boolean; thread: string | null };
	} = $props();

	// what the server last said, and reactions it hasn't confirmed yet, drawn on top so a stale update can't undo a click
	// svelte-ignore state_referenced_locally
	let server = $state(initial);
	const pending = new SvelteMap<string, { ts: string; name: string; on: boolean }>();
	const sending = new Set<string>();
	const thread = $derived.by(() => {
		const mine = me?.slackId;
		if (!mine || !pending.size) return server;
		return {
			...server,
			comments: server.comments.map((c) => {
				let reactions = c.reactions;
				for (const p of pending.values()) if (p.ts === c.ts) reactions = toggled(reactions, p.name, mine, p.on);
				return reactions === c.reactions ? c : { ...c, reactions };
			})
		};
	});
	// svelte-ignore state_referenced_locally
	let connected = $state(slack.connected);
	let editing: string | null = $state(null);
	let busy = $state(false);
	let problem: string | null = $state(null);
	let confirming: string | null = $state(null);
	const found = new SvelteMap<string, string>();
	const foundChannels = new SvelteMap<string, string>();
	const foundEmoji = new SvelteMap<string, string>();

	const me = $derived(page.data.me);
	const canReact = $derived(Boolean(me?.slackId && connected));
	const endpoint = $derived(`/projects/${publicId}/comments`);
	const back = $derived(encodeURIComponent(page.url.pathname));

	onMount(() => {
		const events = new EventSource(endpoint);
		events.onmessage = (event) => (server = JSON.parse(event.data));
		return () => events.close();
	});

	const nameOf = (id: string) =>
		thread.names[id] ?? thread.comments.find((c) => c.slackUserId === id)?.name ?? found.get(id);
	const directory: SlackDirectory = {
		getUser: (id) => {
			const name = nameOf(id);
			return name ? { id, name } : undefined;
		},
		getChannel: (id) => {
			const name = thread.channels?.[id] ?? foundChannels.get(id);
			return name ? { id, name } : undefined;
		},
		searchChannels: async (query) => {
			const response = await fetch(`${endpoint}/people?channels&q=${encodeURIComponent(query)}`);
			const channels: { id: string; name: string }[] = response.ok ? await response.json() : [];
			for (const channel of channels) foundChannels.set(channel.id, channel.name);
			return channels;
		},
		getCustomEmoji: (name) => thread.emoji[name] ?? foundEmoji.get(name),
		searchCustomEmoji: async (query) => {
			const response = await fetch(`${endpoint}/people?emoji&q=${encodeURIComponent(query)}`);
			const emoji: { name: string; url: string }[] = response.ok ? await response.json() : [];
			for (const { name, url } of emoji) foundEmoji.set(name, url);
			return emoji;
		},
		searchUsers: async (query) => {
			const response = await fetch(`${endpoint}/people?q=${encodeURIComponent(query)}`);
			const people: { id: string; name: string }[] = response.ok ? await response.json() : [];
			for (const person of people) found.set(person.id, person.name);
			return people.map((person) => ({ ...person, avatarUrl: `/avatars/${person.id}` }));
		},
		slugifyUrls: async (urls) => {
			const query = new URLSearchParams(urls.map((u) => ['slugs', u]));
			const response = await fetch(`${endpoint}/people?${query}`);
			return response.ok ? await response.json() : {};
		}
	};

	async function send(method: 'POST' | 'PATCH' | 'DELETE', body: object): Promise<boolean> {
		busy = true;
		problem = null;
		try {
			const response = await fetch(endpoint, { method, body: JSON.stringify(body) });
			const result = await response.json().catch(() => ({}));
			if (!response.ok) {
				if (result.problem === 'reconnect') connected = false;
				problem = result.message ?? "Couldn't reach Slack.";
				return false;
			}
			server = result;
			return true;
		} catch (error) {
			reportError('comments', error);
			problem = "Couldn't reach Slack.";
			return false;
		} finally {
			busy = false;
		}
	}

	const post = ({ text, blocks }: SlackComposerPayload) => send('POST', { text, blocks });
	function edit(ts: string) {
		loadComposer().then(
			() => (editing = ts),
			(error) => {
				reportError('comment editor', error);
				problem = "Couldn't load the editor.";
			}
		);
	}
	async function save(ts: string, { text, blocks }: SlackComposerPayload) {
		const saved = await send('PATCH', { ts, text, blocks });
		if (saved) editing = null;
		return saved;
	}
	// shows the reaction right away and leaves the box alone; one request per reaction at a time, always for the latest click
	function react(ts: string, name: string, on: boolean) {
		const key = `${ts} ${name}`;
		pending.set(key, { ts, name, on });
		if (!sending.has(key)) void sync(key);
	}
	async function sync(key: string) {
		sending.add(key);
		problem = null;
		const mine = me?.slackId;
		try {
			for (let want = pending.get(key); want; want = pending.get(key)) {
				const confirmed = server.comments
					.find((c) => c.ts === want?.ts)
					?.reactions.some((r) => r.name === want?.name && mine && r.users.includes(mine));
				if (Boolean(confirmed) !== want.on) {
					const response = await fetch(endpoint, {
						method: 'PUT',
						body: JSON.stringify({ ts: want.ts, reaction: want.name, on: want.on })
					});
					const result = await response.json().catch(() => ({}));
					if (!response.ok) {
						if (result.problem === 'reconnect') connected = false;
						problem = result.message ?? "Couldn't reach Slack.";
						pending.delete(key);
						return;
					}
					server = result;
				}
				// settled unless another click came in while this one was on its way
				if (pending.get(key) === want) pending.delete(key);
			}
		} catch (error) {
			reportError('reactions', error);
			problem = "Couldn't reach Slack.";
			pending.delete(key);
		} finally {
			sending.delete(key);
		}
	}
	function toggled(list: Reaction[], name: string, user: string, on: boolean): Reaction[] {
		const found = list.find((r) => r.name === name);
		if (on === Boolean(found?.users.includes(user))) return list;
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
	async function remove(ts: string) {
		if (await send('DELETE', { ts })) confirming = null;
	}
	const plainBlocks = (text: string) => [
		{
			type: 'rich_text' as const,
			elements: [{ type: 'rich_text_section' as const, elements: [{ type: 'text' as const, text }] }]
		}
	];
	const hasBlocks = (blocks: unknown[] | null): blocks is NonNullable<SlackMessage['blocks']> =>
		Boolean(blocks?.length);
</script>

{#snippet postButton({ send, disabled }: { send: () => void; disabled: boolean })}
	<button type="button" class="platform-button platform-button--small" disabled={disabled || busy} onclick={send}>
		Post
	</button>
{/snippet}

<section class="explorables-comments" aria-labelledby="comments-heading">
	<h2 id="comments-heading">
		Comments{#if slack.thread}<a class="comments-slack" href={slack.thread} target="_blank" rel="noopener">
				Open in Slack
			</a>{/if}
	</h2>
	<SlackDirectoryProvider {directory}>
		{#if thread.comments.length}
			<ul class="comment-list">
				{#each thread.comments as comment (comment.ts)}
					{@const mine = Boolean(me?.slackId && comment.slackUserId === me.slackId && connected)}
					<li class="comment">
						<Avatar username={comment.name ?? '?'} slackId={comment.slackUserId} size="2.5rem" />
						<div class="comment-main">
							<div class="comment-head">
								{#if comment.username}
									<a class="comment-name" href="/users/{comment.username}">{comment.username}</a>
								{:else}
									<span class="comment-name">{comment.name ?? 'Slack user'}</span>
								{/if}
								{#if (mine || canReact) && editing !== comment.ts}
									<div class={['comment-actions', { open: confirming === comment.ts }]}>
										{#if canReact && confirming !== comment.ts}
											<CommentReactions
												reactions={[]}
												names={thread.names}
												emoji={thread.emoji}
												me={me?.slackId ?? null}
												canReact
												head
												onToggle={(name, on) => react(comment.ts, name, on)}
											/>
										{/if}
										{#if mine && confirming === comment.ts}
											<button
												type="button"
												class="comment-action danger"
												disabled={busy}
												onclick={() => remove(comment.ts)}
											>
												Delete
											</button>
											<button type="button" class="comment-action" onclick={() => (confirming = null)}>Cancel</button>
										{:else if mine}
											<button
												type="button"
												class="comment-action"
												onpointerenter={() => loadComposer().catch(() => {})}
												onclick={() => edit(comment.ts)}
											>
												Edit
											</button>
											<button type="button" class="comment-action" onclick={() => (confirming = comment.ts)}>
												Delete
											</button>
										{/if}
									</div>
								{/if}
							</div>
							{#if editing === comment.ts}
								<SlackComposer
									class="comment-composer platform-slack-ui"
									initialBlocks={hasBlocks(comment.blocks) ? (comment.blocks as never) : plainBlocks(comment.text)}
									broadcastKeywords={false}
									disabled={busy}
									ariaLabel="Edit comment"
									onsubmit={(payload) => save(comment.ts, payload)}
								>
									{#snippet sendButton({ send, disabled })}
										<button type="button" class="comment-action" onclick={() => (editing = null)}>Cancel</button>
										<button
											type="button"
											class="platform-button platform-button--small"
											disabled={disabled || busy}
											onclick={send}
										>
											Save
										</button>
									{/snippet}
								</SlackComposer>
							{:else}
								<div class="comment-text">{@html comment.html}</div>
							{/if}
							{#if comment.reactions.length}
								<CommentReactions
									reactions={comment.reactions}
									names={thread.names}
									emoji={thread.emoji}
									me={me?.slackId ?? null}
									{canReact}
									onToggle={(name, on) => react(comment.ts, name, on)}
								/>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		{/if}

		{#if !me}
			<a class="platform-button platform-button--small" href="/{page.data.user ? 'welcome' : 'login'}?next={back}">
				Log in to comment
			</a>
		{:else if !connected}
			{#if slack.canConnect}
				<form method="post" action="/slack/connect">
					<input type="hidden" name="next" value="{page.url.pathname}#comments-heading" />
					<button class="platform-button platform-button--small">Connect Slack to comment</button>
				</form>
			{/if}
		{:else}
			<SlackComposer
				class="comment-composer platform-slack-ui"
				placeholder="Add a comment"
				broadcastKeywords={false}
				disabled={busy}
				onsubmit={post}
				sendButton={postButton}
			/>
		{/if}
		{#if problem}<p class="comment-problem" role="alert">{problem}</p>{/if}
	</SlackDirectoryProvider>
</section>

<style>
	.explorables-comments {
		--font-family-default: var(--font-body);
		margin-top: 2.5rem;
	}
	h2 {
		margin: 0 0 1rem;
		font-size: 1.375rem;
	}
	/* like View all on a profile's project row */
	.comments-slack {
		margin-left: 0.75rem;
		font: 700 1rem var(--font-body);
		white-space: nowrap;
	}
	.comment-list {
		display: grid;
		gap: 1.25rem;
		margin: 0 0 1.5rem;
		padding: 0;
		list-style: none;
	}
	.comment {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: start;
		gap: 0.75rem;
	}
	/* centered on the name and the first line of text */
	.comment > :global(.platform-avatar) {
		margin-top: calc((1.75rem + 1.125rem * 1.4 - 2.5rem) / 2);
	}
	.comment-main {
		min-width: 0;
	}
	.comment-name {
		font-weight: 700;
		text-decoration: none;
	}
	a.comment-name:hover {
		text-decoration: underline;
	}
	.comment-text {
		font-size: 1.125rem;
		line-height: 1.4;
		overflow-wrap: anywhere;
	}
	.comment-text :global(:is(.p-block_kit_renderer, .p-rich_text_block, .p-section_block)) {
		color: inherit;
		font-family: inherit;
		font-size: inherit;
		line-height: inherit;
	}
	.comment-text :global(:is(.c-member_slug--link, .p-rich_text_slug)) {
		background: var(--light-blue);
		color: var(--blue);
	}
	.comment-text :global(a.c-link:has(> .p-rich_text_slug)) {
		text-decoration: none;
	}
	.comment-text :global(a.c-link:not(.c-member_slug, :has(> .p-rich_text_slug))) {
		color: var(--blue);
		text-decoration: underline;
		text-underline-offset: 0.15em;
	}
	.comment-head {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 1.75rem;
	}
	.comment-actions {
		display: flex;
		gap: 0.25rem;
		margin-left: auto;
	}
	@media (hover: hover) {
		.comment-actions:not(.open) {
			opacity: 0;
		}
		.comment:is(:hover, :focus-within) .comment-actions {
			opacity: 1;
		}
	}
	.explorables-comments :global(.comment-reaction-picker) {
		position: relative;
	}
	/* slack's reactions as the site's small buttons: rounded like Edit, gray for others and blue once yours */
	.explorables-comments :global(.c-reaction__face) {
		--face: color-mix(in srgb, var(--ink) 7%, #fff);
		gap: 0.35rem;
		height: 1.875rem;
		padding-inline: 0.4375rem 0.35rem;
		border-radius: 0.5rem;
		background: var(--face);
		color: var(--ink);
		font-family: var(--font-body);
		font-size: 0.9375rem;
		font-weight: 700;
	}
	.explorables-comments :global(.c-reaction:hover .c-reaction__face) {
		background: var(--face);
		box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--ink) 40%, #fff);
	}
	.explorables-comments :global(.c-reaction--reacted .c-reaction__face),
	.explorables-comments :global(.c-reaction--reacted:is(:hover, :focus) .c-reaction__face) {
		--face: var(--blue);
		color: #fff;
		box-shadow: none;
	}
	.explorables-comments :global(.c-reaction--reacted:hover .c-reaction__face) {
		box-shadow: inset 0 0 0 2px var(--navy);
	}
	.explorables-comments :global(.c-reaction:disabled .c-reaction__face) {
		box-shadow: none;
	}
	.explorables-comments :global(.comment-reactors) {
		display: inline-flex;
		align-items: center;
	}
	/* a thin ring in the pill's own color keeps overlapping avatars apart, instead of the usual ink outline */
	.explorables-comments :global(.comment-reactors .platform-avatar) {
		border: 0;
		box-shadow: 0 0 0 1.5px var(--face);
	}
	.explorables-comments :global(.comment-reactors .platform-avatar + .platform-avatar) {
		margin-left: -0.375rem;
	}
	.explorables-comments :global(.comment-reactors-more) {
		margin-left: 0.25rem;
		font-size: 0.75rem;
	}
	.explorables-comments :global(.c-reaction .c-emoji__small) {
		width: 1.25rem;
		height: 1.25rem;
	}
	.explorables-comments :global(.comment-action) {
		padding: 0.25rem 0.6rem;
		border: 0;
		border-radius: 0.5rem;
		background: none;
		color: var(--ink);
		font: inherit;
		font-size: 0.9375rem;
		font-weight: 700;
		cursor: pointer;
	}
	.explorables-comments :global(.comment-action:hover) {
		background: var(--light-blue);
	}
	.explorables-comments :global(.comment-action.danger) {
		background: var(--magenta);
		color: #fff;
	}
	.comment-problem {
		margin: 0.75rem 0 0;
		color: var(--magenta);
		font-weight: 700;
	}
	.comment-main :global(.comment-composer) {
		margin-top: 0.35rem;
	}
</style>
