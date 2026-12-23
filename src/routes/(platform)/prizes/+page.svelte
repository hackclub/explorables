<script lang="ts">
	import { Program } from '#lib/program.ts';
	import { page } from '$app/state';
	import Head from '#lib/components/Head.svelte';
	import PageHero from '#lib/platform/PageHero.svelte';
	import SearchBar from '#lib/platform/SearchBar.svelte';
	import type { Prize } from '#lib/server/prize-list.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const SORTS = {
		popular: 'Most popular',
		cheapest: 'Fewest tokens',
		priciest: 'Most tokens'
	};
	let sort: keyof typeof SORTS = $state('popular');
	let q = $derived(data.q);
	const prizeBySlug = (slug: string) => data.prizes.find((prize) => prize.slug === slug);
	const left = $derived(data.tokens?.left ?? 0);
	const shown = $derived.by(() => {
		const needle = q.trim().toLowerCase();
		const list = data.prizes.filter((prize) => `${prize.name} ${prize.description}`.toLowerCase().includes(needle));
		if (sort === 'popular') list.sort((a, b) => b.popularity - a.popularity);
		else list.sort((a, b) => (a.tokens - b.tokens) * (sort === 'cheapest' ? 1 : -1));
		// pinned prizes stay on top, in their own order
		return [...list.filter((prize) => prize.pinned), ...list.filter((prize) => !prize.pinned)];
	});
	const tokens = (n: number) => `${n} token${n === 1 ? '' : 's'}`;
</script>

<Head title="Prizes" />

{#snippet card(prize: Prize & { label: string | null; locked: boolean })}
	<article class={['prize', { 'is-pinned': prize.pinned }]}>
		{#if prize.image}<enhanced:img class="prize-photo" src={prize.image} alt="" sizes="7.5rem" loading="lazy" />
		{:else}<span class="prize-glyph" aria-hidden="true">{prize.glyph}</span>{/if}
		<div class="prize-body">
			<h3>{prize.name}</h3>
			{#if prize.description}<p>{prize.description}</p>{/if}
			{#if data.tokens && prize.locked}
				<span class="prize-select is-short is-locked" aria-disabled="true">{prize.label}</span>
			{:else if data.tokens}
				<a class={['prize-select', { 'is-short': !prize.label && prize.tokens > left }]} href="/prizes/{prize.slug}">
					Get it ({prize.label ?? tokens(prize.tokens)})
				</a>
			{:else}
				<p class="prize-cost">{prize.label ?? tokens(prize.tokens)}</p>
			{/if}
		</div>
	</article>
{/snippet}

<PageHero title="Prizes!" color="var(--magenta)">
	<p>Get prizes by submitting projects to earn tokens.</p>
	{#if data.tokens}
		<p>
			You have {data.tokens.left}/{data.tokens.earned} tokens left to claim from your {data.tokens.projects}
			project{data.tokens.projects === 1 ? '' : 's'}.
		</p>
		{#if data.claimed}<p class="claimed-now" role="status">Claimed {data.claimed}!</p>{/if}
		{#if data.claims.length}
			<p class="claimed">
				Claimed:
				{#each data.claims as claim, i (claim.prize)}{i ? ', ' : ''}{prizeBySlug(claim.prize)?.name ?? claim.prize}
					x{claim.quantity}{/each}
			</p>
		{/if}
	{:else if page.data.user}
		<a class="platform-button login" href="/welcome?next=%2Fprizes">Set up your account to claim prizes</a>
	{:else}
		<form class="login" method="post" action="/auth/hackclub">
			<input type="hidden" name="next" value="/welcome?next=%2Fprizes" />
			<button class="platform-button">Log in to claim prizes</button>
		</form>
	{/if}
	{#snippet band()}
		<SearchBar action="/prizes" label="Search prizes" placeholder="Search for a prize..." bind:value={q} />
		<div class="platform-band-row">
			<label class="sort">
				Sort by
				<select bind:value={sort}>
					{#each Object.entries(SORTS) as [value, label] (value)}<option {value}>{label}</option>{/each}
				</select>
			</label>
			<p class="platform-band-small platform-push">
				Prize suggestions? <a href="mailto:{Program.CONTACT_EMAIL}">Let us know!</a>
			</p>
		</div>
	{/snippet}
</PageHero>

<div class="platform-page-width prizes">
	{#if shown.length}
		<ul class="prize-grid">
			{#each shown as prize (prize.slug)}<li class={{ 'is-pinned': prize.pinned }}>{@render card(prize)}</li>{/each}
		</ul>
	{:else}
		<p class="platform-row-empty">No prizes match that.</p>
	{/if}
</div>

<style>
	.login {
		margin-top: 1.5rem;
	}
	.claimed-now {
		color: var(--magenta);
		font-weight: 700;
	}
	.claimed {
		font-size: 1rem;
	}
	.prizes {
		padding: 2.5rem 0 4rem;
	}
	.sort {
		display: inline-flex;
		align-items: center;
		gap: 0.75rem;
		font-size: clamp(1rem, 1.5vw, 1.25rem);
		font-weight: 700;
	}
	.sort select {
		padding: 0.4rem 2.5rem 0.4rem 1rem;
		border: 3px solid #fff;
		border-radius: 999px;
		background: #fff
			url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 10'%3E%3Cpath d='M1 1h14L8 9z' fill='%23e11970' stroke='%23e11970' stroke-linejoin='round'/%3E%3C/svg%3E")
			right 0.9rem center / 1rem auto no-repeat;
		color: var(--magenta);
		font: inherit;
		appearance: none;
		cursor: pointer;
	}
	.prize-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(20rem, 100%), 1fr));
		gap: 1.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.prize {
		display: flex;
		gap: 1rem;
		height: 100%;
		padding: 0.75rem;
		border: 2px solid var(--ink);
		border-radius: var(--radius);
		background: #fff;
	}
	.prize-grid > .is-pinned {
		grid-column: 1 / -1;
	}
	.prize.is-pinned {
		border-color: var(--magenta);
		box-shadow: 0 0 0 2px var(--magenta);
	}
	.prize-photo,
	.prize-glyph {
		flex: none;
		width: 7.5rem;
		height: 7.5rem;
		border-radius: 0.5rem;
		background: var(--light-blue);
		object-fit: contain;
	}
	.prize-glyph {
		display: grid;
		place-items: center;
		color: var(--blue);
		font-family: var(--font-heading);
		font-size: 2rem;
	}
	.prize-body {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.4rem;
	}
	.prize h3 {
		margin: 0;
		font-size: 1.375rem;
		line-height: 1.1;
	}
	.prize p {
		margin: 0;
		font-size: 0.9375rem;
		line-height: 1.3;
	}
	.prize-select {
		position: relative;
		display: inline-grid;
		place-items: center;
		min-height: 2.25rem;
		margin-top: auto;
		padding: 0 1rem;
		border-radius: 0.5rem;
		background: var(--magenta);
		color: #fff;
		font-size: 0.875rem;
		font-weight: 700;
		text-decoration: none;
		transition: translate var(--spring-duration) var(--spring);
	}
	/* covers the spot it lifts from, so hovering can't flicker */
	.prize-select::before {
		content: '';
		position: absolute;
		inset: -4px;
	}
	.prize-select {
		white-space: nowrap;
	}
	@media (width < 24rem) {
		.prize-photo,
		.prize-glyph {
			width: 5.5rem;
			height: 5.5rem;
		}
	}
	.prize-select.is-short {
		background: rgb(225 25 112 / 45%);
	}
	.prize-select.is-locked {
		cursor: not-allowed;
	}
	@media (hover: hover) {
		.prize-select:not(.is-locked):hover {
			translate: 0 -2px;
		}
	}
	.prize-cost {
		margin-top: auto;
		font-size: 0.875rem;
		font-weight: 700;
	}
</style>
