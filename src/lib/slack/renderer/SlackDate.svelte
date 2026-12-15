<script lang="ts">
	import { formatSlackDate } from './dates';
	import { getRendererOptions } from './options.svelte';
	import { safeHref } from './safe';

	let { ts, format, link, fallback }: { ts: number | string; format: string; link?: string; fallback?: string } =
		$props();

	const options = getRendererOptions();
	// comments render on the server, which doesn't know the reader's time zone
	const text = $derived(fallback || formatSlackDate(ts, format, { time24: options.time24 }));
	const href = $derived(safeHref(link));
</script>

{#if href}<a target="_blank" class="c-link" data-qa="mrkdwn_date" {href} rel="noopener noreferrer">
		{text}
	</a>{:else}<span data-qa="mrkdwn_date" class="c-mrkdwn__date">{text}</span>{/if}
