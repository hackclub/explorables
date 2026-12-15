<script lang="ts">
	import { getDirectory } from '../shared/directory.svelte';
	import type { RichTextMessageMention } from '../shared/types';
	import { safeHref } from './safe';

	const LOCK_PATH =
		'M10 3a3 3 0 0 1 3 3v1.5H7V6a3 3 0 0 1 3-3M5.5 7.5V6a4.5 4.5 0 0 1 9 0v1.5h.25A2.25 2.25 0 0 1 17 9.75v6.5A1.75 1.75 0 0 1 15.25 18H4.75A1.75 1.75 0 0 1 3 16.25v-6.5A2.25 2.25 0 0 1 5.25 7.5z';
	const MESSAGE_PATH =
		'M17 10a7 7 0 1 0-3.605 6.124l.128-.057a.8.8 0 0 1 .274-.037l.138.02 2.795.68-.68-2.795-.02-.138a.75.75 0 0 1 .094-.402A7 7 0 0 0 17 10m1.5 0a8.5 8.5 0 0 1-.925 3.857l.904 3.715a.75.75 0 0 1-.907.907l-3.715-.904A8.5 8.5 0 1 1 18.5 10';

	/** slack's MessageMention: a slug labelled like MessageSlugRichTextLabel */
	let { element }: { element: RichTextMessageMention } = $props();

	const directory = getDirectory();
	const channel = $derived(directory.getChannel(element.channel_id));
	const author = $derived(element.author_id ? directory.getUser(element.author_id)?.name : undefined);
	const href = $derived(safeHref(element.url));
	const disabled = $derived(!channel || !author || !href);
</script>

{#snippet slug()}
	<div
		class="p-rich_text_slug{disabled
			? ' p-rich_text_slug--disabled'
			: ''} c-base_entity c-base_entity--small c-base_entity--has-avatar"
		data-id={element.message_ts}
		data-stringify-type={href ? 'replace' : undefined}
		data-stringify-text={href}
	>
		<svg viewBox="0 0 20 20" data-5jx="true" aria-hidden="true" class="is-inline">
			<path fill="currentColor" d={MESSAGE_PATH} />
		</svg>
		<div class="c-base_entity__text-contents">
			<span class="c-base_entity__text">
				{#if !channel || !author}
					Private message
				{:else if channel.isIm}
					{author}
				{:else if channel.isMpim}
					{author} with {channel.name}
				{:else}
					{author} in
					{#if channel.isPrivate}<svg viewBox="0 0 20 20" data-5jx="true" aria-hidden="true" class="is-inline">
							<path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d={LOCK_PATH} />
						</svg>{/if}{channel.name}
				{/if}
			</span>
		</div>
	</div>
{/snippet}

{#if disabled}
	<span class="c-link--button c-link--underline-inherit">{@render slug()}</span>
{:else}
	<a target="_blank" class="c-link c-link--underline-inherit" {href} rel="noopener noreferrer">
		{@render slug()}
	</a>
{/if}
