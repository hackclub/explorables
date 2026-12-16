<script lang="ts">
	import { getDirectory } from '../shared/directory.svelte';
	import Missing from './Missing.svelte';
	import { getRendererOptions } from './options.svelte';

	let { id, fallback }: { id: string; fallback?: string } = $props();

	const directory = getDirectory();
	const options = getRendererOptions();
	const name = $derived(directory.getUser(id)?.name ?? fallback);
	const href = $derived(options.userHref?.(id));
	const external = $derived(Boolean(href?.startsWith('http')));
</script>

{#if !name}<Missing width={120} />{:else}<!-- svelte-ignore a11y_missing_attribute --><a
		class="c-link c-member_slug c-member_slug--dark c-member_slug--link{id === options.currentUserId
			? ' c-member_slug--mention'
			: ''}"
		{href}
		target={external ? '_blank' : undefined}
		rel={external ? 'noopener' : undefined}
		data-member-id={id}
		data-stringify-type="mention"
		data-stringify-id={id}
		data-stringify-label="@{name}"
	>
		@{name}
	</a>{/if}
