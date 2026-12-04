<script lang="ts">
	import '#lib/slack/styles/tokens.css';
	import '#lib/slack/styles/renderer.css';
	import '#lib/slack/styles/composer.css';
	import '#lib/slack/styles/autocomplete.css';
	import '#lib/slack/styles/emoji-picker.css';
	import { onMount } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { page } from '$app/state';
	import Avatar from '#lib/platform/Avatar.svelte';
	import type { CommentThread } from '#lib/server/comments.ts';
	import type { SlackComposerPayload } from '#lib/slack/composer/types.ts';
	import Blocks from '#lib/slack/renderer/Blocks.svelte';
	import Mrkdwn from '#lib/slack/renderer/Mrkdwn.svelte';
	import { setRendererOptions } from '#lib/slack/renderer/options.svelte.ts';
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
		slack: { canConnect: boolean; connected: boolean };
	} = $props();

	// svelte-ignore state_referenced_locally
	let thread = $state(initial);
	// svelte-ignore state_referenced_locally
	let connected = $state(slack.connected);
	let editing: string | null = $state(null);
	let busy = $state(false);
	let problem: string | null = $state(null);
	let confirming: string | null = $state(null);
	const found = new SvelteMap<string, string>();
	const foundChannels = new SvelteMap<string, string>();
	const foundEmoji = new SvelteMap<string, string>();
	// loaded in the browser only, since Quill needs the DOM
	let SlackComposer: typeof import('#lib/slack/composer/SlackComposer.svelte').default | null = $state(null);

	const me = $derived(page.data.me);
	const endpoint = $derived(`/projects/${publicId}/comments`);
	const back = $derived(encodeURIComponent(page.url.pathname));

	onMount(() => {
		import('#lib/slack/composer/SlackComposer.svelte').then((module) => (SlackComposer = module.default));
		const events = new EventSource(endpoint);
		events.onmessage = (event) => (thread = JSON.parse(event.data));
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
			return people.map((person) => ({ ...person, avatarUrl: `https://cachet.hackclub.com/users/${person.id}/r` }));
		},
		slugifyUrls: async (urls) => {
			const query = new URLSearchParams(urls.map((u) => ['slugs', u]));
			const response = await fetch(`${endpoint}/people?${query}`);
			return response.ok ? await response.json() : {};
		}
	};
	setRendererOptions({
		get currentUserId() {
			return me?.slackId ?? undefined;
		}
	});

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
			thread = result;
			return true;
		} catch {
			problem = "Couldn't reach Slack.";
			return false;
		} finally {
			busy = false;
		}
	}

	const post = ({ text, blocks }: SlackComposerPayload) => send('POST', { text, blocks });
	async function save(ts: string, { text, blocks }: SlackComposerPayload) {
		const saved = await send('PATCH', { ts, text, blocks });
		if (saved) editing = null;
		return saved;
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
	<button type="button" class="button button--small" disabled={disabled || busy} onclick={send}>Post</button>
{/snippet}

<section class="explorables-comments" aria-labelledby="comments-heading">
	<h2 id="comments-heading">Comments</h2>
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
								{#if mine && editing !== comment.ts}
									<div class={['comment-actions', { open: confirming === comment.ts }]}>
										{#if confirming === comment.ts}
											<button
												type="button"
												class="comment-action danger"
												disabled={busy}
												onclick={() => remove(comment.ts)}
											>
												Delete
											</button>
											<button type="button" class="comment-action" onclick={() => (confirming = null)}>Cancel</button>
										{:else}
											<button type="button" class="comment-action" onclick={() => (editing = comment.ts)}>Edit</button>
											<button type="button" class="comment-action" onclick={() => (confirming = comment.ts)}>
												Delete
											</button>
										{/if}
									</div>
								{/if}
							</div>
							{#if editing === comment.ts && SlackComposer}
								<SlackComposer
									class="comment-composer"
									initialBlocks={hasBlocks(comment.blocks) ? (comment.blocks as never) : plainBlocks(comment.text)}
									broadcastKeywords={false}
									disabled={busy}
									ariaLabel="Edit comment"
									onsubmit={(payload) => save(comment.ts, payload)}
								>
									{#snippet sendButton({ send, disabled })}
										<button type="button" class="comment-action" onclick={() => (editing = null)}>Cancel</button>
										<button type="button" class="button button--small" disabled={disabled || busy} onclick={send}>
											Save
										</button>
									{/snippet}
								</SlackComposer>
							{:else}
								<div class="comment-text">
									{#if hasBlocks(comment.blocks)}
										<Blocks blocks={comment.blocks} />
									{:else}
										<Mrkdwn text={comment.text} />
									{/if}
								</div>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		{/if}

		{#if !me}
			<a class="button button--small" href="/{page.data.user ? 'welcome' : 'login'}?next={back}">Log in to comment</a>
		{:else if !connected}
			{#if slack.canConnect}
				<form method="post" action="/slack/connect">
					<input type="hidden" name="next" value="{page.url.pathname}#comments-heading" />
					<button class="button button--small">Connect Slack to comment</button>
				</form>
			{/if}
		{:else if SlackComposer}
			<SlackComposer
				class="comment-composer"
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
	.comment > :global(.avatar) {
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
	.comment-text :global(a.c-link:not(.c-member_slug, :has(> .p-rich_text_slug))),
	.explorables-comments :global(.ql-editor a) {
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
	.comment-action {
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
	.comment-action:hover {
		background: var(--light-blue);
	}
	.comment-action.danger {
		background: var(--magenta);
		color: #fff;
	}
	.comment-problem {
		margin: 0.75rem 0 0;
		color: var(--magenta);
		font-weight: 700;
	}
	.explorables-comments :global(.comment-composer.c-wysiwyg_container) {
		border: 2px solid var(--ink);
		border-radius: var(--radius);
		background: #fff;
		box-shadow: none;
	}
	.explorables-comments :global(.comment-composer .c-wysiwyg_container__formatting) {
		border-radius: calc(var(--radius) - 2px) calc(var(--radius) - 2px) 0 0;
		background: var(--light-blue);
	}
	.explorables-comments :global(.comment-composer .c-icon_button[aria-pressed='true']) {
		background: var(--blue);
		color: #fff;
	}
	.explorables-comments :global(.comment-composer .c-wysiwyg_container__footer) {
		align-items: center;
		padding: 0.25rem 0.75rem 0.5rem 0.625rem;
	}
	.explorables-comments
		:global(.comment-composer :is(.c-wysiwyg_container__toolbar_buttons, .c-wysiwyg_container__suffix)) {
		padding: 0;
	}
	.explorables-comments :global(.comment-composer .c-wysiwyg_container__suffix .button) {
		padding: 0.5rem 0.9rem;
		font-size: 1rem;
	}
	.explorables-comments :global(.comment-composer.c-wysiwyg_container--input_focused) {
		outline: 3px solid var(--sky-blue);
		outline-offset: 1px;
	}
	.explorables-comments :global(.comment-composer .c-wysiwyg_container__suffix) {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.explorables-comments :global(.c-dialog__content) {
		border: 2px solid var(--ink);
		border-radius: 1rem;
		background: #fff;
		box-shadow: 8px 8px 0 var(--navy);
		font-family: var(--font-body);
	}
	.explorables-comments :global(:is(.c-dialog__header, .c-dialog__footer)) {
		background: none;
	}
	.explorables-comments :global(.c-dialog__title) {
		font-size: 1.375rem;
		font-weight: 700;
	}
	.explorables-comments :global(.c-dialog__close:hover) {
		background: var(--light-blue);
	}
	.explorables-comments :global(.c-dialog .c-label__text) {
		font-size: 1rem;
		font-weight: 700;
	}
	.explorables-comments :global(.c-dialog input.c-input_text) {
		padding: 0.6rem 0.75rem;
		border: 2px solid var(--ink);
		border-radius: 0.5rem;
		box-shadow: none;
		font: inherit;
		font-size: 1rem;
		font-weight: 400;
	}
	.explorables-comments :global(.c-dialog input.c-input_text:focus) {
		outline: 3px solid var(--sky-blue);
		outline-offset: 1px;
		box-shadow: none;
	}
	.explorables-comments :global(.c-dialog__footer_buttons) {
		align-items: center;
		gap: 0.75rem;
	}
	.explorables-comments :global(.c-dialog__footer_buttons .button) {
		margin: 0;
	}
	.explorables-comments :global(.c-dialog__go:disabled) {
		opacity: 0.5;
		cursor: default;
	}
	/* the composer's rules are layered, so the site's unlayered img reset beats them */
	.explorables-comments :global(.ql-editor img.emoji) {
		display: inline;
	}
	.explorables-comments :global(.p-composer__body) {
		flex-wrap: wrap;
	}
	.explorables-comments :global(:is(.c-menu.p-emoji_picker, .c-texty_autocomplete, [data-qa='p-composer-menu'])) {
		overflow: hidden;
		border: 2px solid var(--ink);
		border-radius: var(--radius);
		background: #fff;
		box-shadow: 6px 6px 0 var(--navy);
		font-family: var(--font-body);
	}
	.explorables-comments :global(.c-menu.p-emoji_picker) {
		width: calc(361px + 4px);
	}
	.explorables-comments :global(.c-menu.p-emoji_picker .c-tabs__tab:is(.c-tabs__tab--active, :hover, :active)),
	.explorables-comments :global(.p-emoji_picker__list_item:hover),
	.explorables-comments
		:global(
			.c-texty_autocomplete__result:is(
				.c-texty_autocomplete__result--selected,
				.c-texty_autocomplete__result--pseudo-selected
			)
		) {
		background: var(--light-blue);
	}
	.explorables-comments :global(.p-emoji_picker input.p-emoji_picker__input) {
		border: 2px solid var(--ink);
		border-radius: 0.5rem;
		box-shadow: none;
		font: inherit;
	}
	.explorables-comments :global(.p-emoji_picker input.p-emoji_picker__input:focus) {
		outline: 3px solid var(--sky-blue);
		outline-offset: 1px;
		box-shadow: none;
	}
	.explorables-comments :global(.c-menu.p-emoji_picker .p-emoji_picker__group_tabs-menu) {
		display: flex;
		gap: 2px;
		margin: 0;
		padding: 0.5rem 0.5rem 0;
	}
	.explorables-comments :global(.c-menu.p-emoji_picker .c-tabs__tab) {
		display: grid;
		flex: 1 1 0;
		place-items: center;
		height: 2rem;
		margin: 0;
		padding: 0;
		border-radius: 0.5rem;
		color: var(--ink);
	}
	.explorables-comments :global(.c-menu.p-emoji_picker .c-tabs__tab_content) {
		display: grid;
		place-items: center;
	}
	.explorables-comments :global(.c-menu.p-emoji_picker .p-emoji_picker__input_container) {
		padding: 0.5rem 0.75rem;
	}
	.explorables-comments :global(.p-emoji_picker__preview_text) {
		background: none;
		color: var(--ink);
		font-family: var(--font-body);
	}
	.explorables-comments :global(.p-emoji_picker__preview_aliases) {
		color: rgb(0 0 0 / 60%);
	}
	.explorables-comments :global([data-qa='p-composer-menu'] .c-menu_item__button) {
		color: var(--ink);
		font-family: var(--font-body);
	}
	.explorables-comments :global([data-qa='p-composer-menu'] .c-menu_item__button:is(:hover, :focus-visible)) {
		background: var(--light-blue);
		color: var(--ink);
	}
	.explorables-comments :global(.p-emoji_picker__heading) {
		background: #fff;
		font-family: var(--font-body);
		font-weight: 700;
	}
	.explorables-comments :global(.p-emoji_picker__footer) {
		border-top: 2px solid var(--light-blue);
		background: #fff;
	}
	@media (width < 25rem) {
		.explorables-comments :global(.c-simple_emoji_picker_anchor) {
			left: 0;
		}
		.explorables-comments :global(.p-emoji_picker) {
			zoom: 0.8;
		}
	}
	.comment-main :global(.comment-composer) {
		margin-top: 0.35rem;
	}
</style>
