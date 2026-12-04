<script lang="ts">
	import type { Snippet } from 'svelte';
	import Dashes from './Dashes.svelte';
	import PlatformHeader from './PlatformHeader.svelte';

	let { labelledby, children }: { labelledby: string; children: Snippet } = $props();
</script>

<div class="sky">
	<PlatformHeader />
	<section class="panel" aria-labelledby={labelledby}>
		{@render children()}
	</section>
	<Dashes />
</div>
