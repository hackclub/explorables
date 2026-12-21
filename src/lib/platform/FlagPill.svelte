<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Flag } from '#lib/flags.ts';

	let { flag, children }: { flag: Flag; children?: Snippet } = $props();
	const setter = $derived(flag.byClaude ? 'Claude' : (flag.setBy?.username ?? 'someone'));
	let failed = $state(false);
</script>

<span class="flag-pill" title="{flag.flag} ({setter}){flag.note ? `: ${flag.note}` : ''}">
	{#if flag.byClaude}
		<svg class="flag-face" viewBox="0 0 16 16" aria-hidden="true">
			<circle cx="8" cy="8" r="8" fill="#d97757" />
			<g stroke="#fff" stroke-width="1.6" stroke-linecap="round">
				{#each [0, 45, 90, 135] as angle (angle)}<path d="M8 3.2v9.6" transform="rotate({angle} 8 8)" />{/each}
			</g>
		</svg>
	{:else if flag.setBy?.slackId && !failed}
		<img class="flag-face" src="/avatars/{flag.setBy.slackId}" alt="" onerror={() => (failed = true)} />
	{:else}
		<span class="flag-face flag-letter" aria-hidden="true">{setter.slice(0, 1).toUpperCase()}</span>
	{/if}
	<span class="flag-name">{flag.flag}</span>
	<span class="visually-hidden">set by {setter}</span>
	{@render children?.()}
</span>

<style>
	.flag-pill {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		max-width: 100%;
		height: 1.375rem;
		padding-right: 0.5rem;
		border-radius: 999px;
		background: color-mix(in srgb, var(--ink) 9%, #fff);
		font-size: 0.8125rem;
		line-height: 1;
		white-space: nowrap;
	}
	.flag-face {
		flex: none;
		width: 1.375rem;
		height: 1.375rem;
		border-radius: 50%;
		object-fit: cover;
	}
	.flag-letter {
		display: grid;
		place-items: center;
		background: var(--navy);
		color: #fff;
		font-size: 0.6875rem;
		font-weight: 700;
	}
	.flag-name {
		overflow: hidden;
		text-overflow: ellipsis;
	}
</style>
