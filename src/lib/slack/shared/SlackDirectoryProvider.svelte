<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { SlackDirectory } from './directory';
	import { setDirectory } from './directory.svelte';

	let { directory, children }: { directory: SlackDirectory; children: Snippet } = $props();

	// svelte-ignore state_referenced_locally
	setDirectory(directory);
</script>

{@render children()}
