<script lang="ts">
	import type { SlackMessage } from '../shared/types';
	import { isAdjacentMessage } from './grouping';
	import { type RendererOptions, setRendererOptions } from './options.svelte';
	import SlackMessageView from './SlackMessage.svelte';

	/** messages oldest first, grouping consecutive messages from one sender as slack does */
	let { messages, currentUserId, time24 }: { messages: SlackMessage[] } & RendererOptions = $props();

	setRendererOptions({
		get currentUserId() {
			return currentUserId;
		},
		get time24() {
			return time24;
		}
	});
</script>

<div class="c-message_list">
	{#each messages as message, i (message.ts)}
		<SlackMessageView {message} adjacent={isAdjacentMessage(messages[i - 1], message)} />
	{/each}
</div>
