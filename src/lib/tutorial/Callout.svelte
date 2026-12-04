<script lang="ts">
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();
</script>

<p class="callout">{@render children()}</p>

<style>
	.callout {
		position: relative;
		margin: 0;
		padding: 1rem 1.25rem 1rem 2rem;
		border-radius: var(--radius);
		background: rgb(225 25 112 / 8%);
		/* --magenta darkened, since --magenta on this tint misses 4.5:1 for small text */
		color: #b8125a;
	}
	.callout::before {
		content: '';
		position: absolute;
		top: 0.9rem;
		bottom: 0.9rem;
		left: 0.9rem;
		width: 5px;
		border-radius: 3px;
		background: var(--magenta);
	}
</style>
