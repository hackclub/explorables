<script lang="ts">
	import Blocks from '#lib/slack/renderer/Blocks.svelte';
	import Mrkdwn from '#lib/slack/renderer/Mrkdwn.svelte';
	import { setRendererOptions } from '#lib/slack/renderer/options.svelte.ts';
	import type { SlackDirectory } from '#lib/slack/shared/directory.ts';
	import { setDirectory } from '#lib/slack/shared/directory.svelte.ts';
	import type { SlackMessage } from '#lib/slack/shared/types.ts';

	let {
		text,
		blocks,
		directory,
		viewer
	}: { text: string; blocks: unknown[] | null; directory: SlackDirectory; viewer: string | null } = $props();

	// rendered once to a string, so props never change
	// svelte-ignore state_referenced_locally
	setDirectory(directory);
	// svelte-ignore state_referenced_locally
	setRendererOptions({ currentUserId: viewer ?? undefined });
</script>

{#if blocks?.length}<Blocks blocks={blocks as SlackMessage['blocks']} />{:else}<Mrkdwn {text} />{/if}
