<script lang="ts">
	import type { Snippet } from 'svelte';

	let { open = false, children }: { open?: boolean; children: Snippet } = $props();
</script>

<details class="admin" {open}>
	<summary>Admin</summary>
	<div class="admin-menu">{@render children()}</div>
</details>

<style>
	.admin {
		position: relative;
		justify-self: end;
	}
	.admin summary {
		padding: 0.35rem 0.8rem;
		border-radius: 999px;
		background: var(--ink);
		color: #fff;
		font-size: 0.875rem;
		font-weight: 700;
		list-style: none;
		cursor: pointer;
	}
	.admin summary::-webkit-details-marker {
		display: none;
	}
	.admin-menu {
		position: absolute;
		z-index: 5;
		top: calc(100% + 0.4rem);
		right: 0;
		display: grid;
		gap: 0.4rem;
		width: max-content;
		max-width: 16rem;
		padding: 0.5rem;
		border: 2px solid var(--ink);
		border-radius: var(--radius);
		background: #fff;
		box-shadow: 6px 6px 0 var(--navy);
	}
	.admin-menu :global(form) {
		margin: 0;
	}
	.admin-menu :global(button) {
		width: 100%;
		padding: 0.5rem 0.75rem;
		border: 0;
		border-radius: 0.5rem;
		background: none;
		font: inherit;
		font-weight: 700;
		text-align: left;
		cursor: pointer;
	}
	.admin-menu :global(button:hover) {
		background: var(--light-blue);
	}
	.admin-menu :global(p) {
		margin: 0;
		padding: 0 0.75rem 0.25rem;
		color: rgb(0 0 0 / 60%);
		font-size: 0.875rem;
	}
</style>
