<script lang="ts">
	import { getDirectory } from '../shared/directory.svelte';
	import Missing from './Missing.svelte';
	import { getRendererOptions } from './options.svelte';

	let { id, fallback }: { id: string; fallback?: string } = $props();

	const directory = getDirectory();
	const channel = $derived(directory.getChannel(id));
	const name = $derived(channel?.name ?? fallback);
	const options = getRendererOptions();
	const href = $derived(options.channelHref?.(id));
</script>

{#if !name}<Missing width={160} channel />{:else}<!-- svelte-ignore a11y_missing_attribute --><a
		class="c-link c-mrkdwn__channel c-member_slug internal_channel_link c-member_slug--link"
		{href}
		target={href ? '_blank' : undefined}
		rel={href ? 'noopener' : undefined}
		data-channel-id={id}
		data-stringify-type="channel"
		aria-label={channel?.isPrivate ? `${name} (private)` : undefined}
	>
		{#if channel?.isPrivate}<svg viewBox="0 0 20 20" data-5jx="true" aria-hidden="true" class="is-inline">
				<path
					fill="currentColor"
					fill-rule="evenodd"
					clip-rule="evenodd"
					d="M10 3a3 3 0 0 1 3 3v1.5H7V6a3 3 0 0 1 3-3M5.5 7.5V6a4.5 4.5 0 0 1 9 0v1.5h.25A2.25 2.25 0 0 1 17 9.75v6.5A1.75 1.75 0 0 1 15.25 18H4.75A1.75 1.75 0 0 1 3 16.25v-6.5A2.25 2.25 0 0 1 5.25 7.5z"
				/>
			</svg>{:else}#{/if}{name}
	</a>{/if}
