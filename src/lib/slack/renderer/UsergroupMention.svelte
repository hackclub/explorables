<script lang="ts">
	import { getDirectory } from '../shared/directory.svelte';
	import Missing from './Missing.svelte';

	let { id, fallback }: { id: string; fallback?: string } = $props();

	const directory = getDirectory();
	const group = $derived(directory.getUsergroup?.(id));
	const label = $derived(group ? `@${group.handle}` : fallback);
</script>

{#if !label}<Missing width={80} />{:else}<!-- svelte-ignore a11y_missing_attribute --><a
		class="c-link c-mrkdwn__user_group c-mrkdwn__user_group--link"
		data-user-group-id={id}
		data-stringify-type="mention"
		data-stringify-label={label}
	>
		{label}
	</a>{/if}
