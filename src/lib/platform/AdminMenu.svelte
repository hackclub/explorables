<script lang="ts">
	import type { Snippet } from 'svelte';
	import PopMenu from './PopMenu.svelte';

	let { open = false, children }: { open?: boolean; children: Snippet } = $props();
</script>

<div class="admin">
	<PopMenu label="Admin" {open}>
		<div class="admin-menu">{@render children()}</div>
	</PopMenu>
</div>

<style>
	.admin {
		justify-self: end;
	}
	.admin-menu {
		display: grid;
	}
	.admin-menu :global(form) {
		margin: 0;
	}
	.admin-menu :global(:is(button, a)) {
		display: block;
		width: 100%;
		padding: 0.5rem 0.75rem;
		border: 0;
		border-radius: 0.5rem;
		background: none;
		font: inherit;
		color: inherit;
		font-weight: 700;
		text-align: left;
		text-decoration: none;
		cursor: pointer;
	}
	.admin-menu :global(:is(button, a):hover) {
		background: var(--light-blue);
	}
	.admin-menu :global(p) {
		margin: 0;
		padding: 0.5rem 0.75rem;
		color: rgb(0 0 0 / 60%);
		font-size: 0.875rem;
	}
</style>
