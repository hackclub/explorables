<script lang="ts">
	import { lockFilledPath, messagePath } from '../composer/icons';
	import { getDirectory } from '../shared/directory.svelte';
	import type { RichTextMessageMention } from '../shared/types';
	import { safeHref } from './safe';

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
			<path fill="currentColor" d={messagePath} />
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
							<path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d={lockFilledPath} />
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
