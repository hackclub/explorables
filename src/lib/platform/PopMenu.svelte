<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		label,
		open = false,
		class: className,
		children
	}: { label: string; open?: boolean; class?: string; children: Snippet } = $props();
	const id = $props.id();
	let panel: HTMLDivElement | undefined = $state();
	$effect(() => {
		if (open && panel && !panel.matches(':popover-open')) panel.showPopover();
	});
</script>

<button class={['pop-button', className]} popovertarget="pop-{id}" style:anchor-name="--pop-{id}" type="button">
	{label}
	<svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true">
		<path
			d="M1 1l4 4 4-4"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	</svg>
</button>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
	class="pop-panel"
	id="pop-{id}"
	popover="auto"
	style:position-anchor="--pop-{id}"
	bind:this={panel}
	onclick={(event) => (event.target as Element).closest('a') && panel?.hidePopover()}
>
	{@render children()}
</div>

<style>
	.pop-button {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.35rem 0.8rem;
		border: 0;
		border-radius: 999px;
		background: var(--ink);
		color: #fff;
		font: inherit;
		font-size: 0.875rem;
		font-weight: 700;
		cursor: pointer;
	}
	.pop-panel {
		position: fixed;
		inset: auto;
		width: max-content;
		max-width: 18rem;
		margin: 0.4rem 0;
		padding: 0.5rem;
		border: 2px solid var(--ink);
		border-radius: var(--radius);
		background: #fff;
		color: var(--ink);
		box-shadow: 6px 6px 0 var(--navy);
		font-size: 0.875rem;
		position-area: bottom span-left;
		position-try-fallbacks: flip-block;
	}
</style>
