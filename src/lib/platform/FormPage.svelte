<script lang="ts">
	import type { Snippet } from 'svelte';
	import Dashes from './Dashes.svelte';
	import PlatformHeader from './PlatformHeader.svelte';

	let { labelledby, children }: { labelledby: string; children: Snippet } = $props();
</script>

<div class="platform-sky">
	<PlatformHeader />
	<section class="platform-panel" aria-labelledby={labelledby}>
		{@render children()}
	</section>
	<Dashes />
</div>
