<script lang="ts">
	import type { Snippet } from 'svelte';
	import { iconPaths } from '../composer/icons';
	import { safeHref } from './safe';

	let { url, slug = false, children }: { url: string; slug?: boolean; children: Snippet } = $props();

	// a link to anything but a web or mail address shows as its text
	const href = $derived(safeHref(url));
</script>

{#if !href}
	{@render children()}
{:else if slug}
	<a
		target="_blank"
		class="c-link c-link--underline-inherit"
		data-stringify-link={href}
		{href}
		rel="noopener noreferrer"
	>
		<span class="p-rich_text_slug c-base_entity c-base_entity--small c-base_entity--has-avatar">
			<svg viewBox="0 0 20 20" data-5jx="true" aria-hidden="true" class="is-inline">{@html iconPaths.link}</svg>
			<span class="c-base_entity__text-contents"><span class="c-base_entity__text">{@render children()}</span></span>
		</span>
	</a>
{:else}
	<a target="_blank" class="c-link" data-stringify-link={href} {href} rel="noopener noreferrer">
		{@render children()}
	</a>
{/if}
