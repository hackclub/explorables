<script lang="ts">
	import ArrowIcon from '#lib/components/ArrowIcon.svelte';
	import Head from '#lib/components/Head.svelte';
	import Dashes from '#lib/platform/Dashes.svelte';
	import NewProjectButton from '#lib/platform/NewProjectButton.svelte';
	import PageHero from '#lib/platform/PageHero.svelte';
	import PageTitle from '#lib/platform/PageTitle.svelte';
	import ProjectCard from '#lib/platform/ProjectCard.svelte';
	import ProjectRow from '#lib/platform/ProjectRow.svelte';
	import SearchBar from '#lib/platform/SearchBar.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// signed-in explorers reach / as /explore, so landing anchors like /#faq land here
	$effect(() => {
		const id = decodeURIComponent(location.hash.slice(1));
		if (id && !document.getElementById(id)) location.replace(`/about${location.hash}`);
	});

	const FALLBACK_CHIPS = ['physics', 'economics', 'music', 'programming'];
	const chips = $derived(data.tags.length >= 4 ? data.tags.slice(0, 4).map((t) => t.tag) : FALLBACK_CHIPS);
	const TIERS = [3, 2.25, 1.6875];
	const NUDGES = [0, 0.12, -0.06, 0.18, 0.04];
	const cloud = $derived(
		data.tags.map((t, i) => ({
			...t,
			size: TIERS[Math.min(2, Math.floor((3 * i) / data.tags.length))],
			nudge: NUDGES[i % NUDGES.length]
		}))
	);
	const listQuery = (page: number) => {
		const query = new URLSearchParams();
		if (data.q) query.set('q', data.q);
		if (data.tag) query.set('tag', data.tag);
		if (!data.q && !data.tag) query.set('all', '');
		if (page > 1) query.set('page', String(page));
		return `?${query}`.replace(/=(&|$)/g, '$1');
	};
	const plural = (n: number) => `${n} explorable${n === 1 ? '' : 's'}`;
</script>

<Head title="Explore" />

<PageHero title="Explore!" color="var(--blue)">
	{#if data.drafts.length}
		{@const [draft] = data.drafts}
		<p>Check out explorables made by other teens.</p>
		<div class="platform-sky-lead explore-draft">
			<a class="explore-draft-card" href="/projects/{draft.publicId}">
				<span class="explore-draft-label">Your draft</span>
				<strong>{draft.title}</strong>
				<span class="explore-draft-arrow" aria-hidden="true"><ArrowIcon /></span>
			</a>
			{#if data.drafts.length > 1}<a href="/projects">All your projects</a>{/if}
		</div>
	{:else}
		<div class="platform-sky-lead">
			Check out explorables made by other teens. <NewProjectButton label="Wanna make one yourself?" />
		</div>
	{/if}
	{#snippet band()}
		<SearchBar action="/explore" label="Search explorables" placeholder="Search for a project..." value={data.q} />
		<div class="platform-band-row">
			<ul class="platform-chips" aria-label="Topics">
				{#each chips as chip (chip)}
					<li>
						<a
							class="platform-chip"
							href="/explore?tag={encodeURIComponent(chip)}"
							aria-current={data.tag === chip ? 'page' : undefined}
						>
							{chip}
						</a>
					</li>
				{/each}
			</ul>
			{#if cloud.length > chips.length}<a class="platform-band-small" href="#tags">See more tags...</a>{/if}
			<a class="platform-button platform-push" href="/explore/random">I'm feeling hacky!</a>
		</div>
	{/snippet}
</PageHero>

<div class="platform-page-width">
	{#if data.mode === 'rows'}
		<div class="platform-rows">
			<ProjectRow id="featured" title="Featured explorables" projects={data.featured}>
				{#snippet after()}
					<button type="button" class="platform-help">
						?<span class="platform-help-text" role="tooltip">Explorables picked by the Hack Club team.</span>
					</button>
				{/snippet}
			</ProjectRow>
			<ProjectRow id="newest" title="Newly released!" projects={data.newest} />
			<ProjectRow id="top" title="Top (all time)" projects={data.top} />
			{#if data.total > 0}
				<p class="show-all">
					<a class="platform-button" style:--fill="var(--blue)" style:--shadow="var(--navy)" href="/explore?all">
						Show all {plural(data.total)}
						<ArrowIcon />
					</a>
				</p>
			{/if}
		</div>
	{:else}
		<section class="results" aria-labelledby="results-heading">
			<h2 id="results-heading" class="platform-row-title">
				{#if data.q && data.tag}{plural(data.total)} tagged {data.tag} matching "{data.q}"
				{:else if data.q}{plural(data.total)} matching "{data.q}"
				{:else if data.tag}{plural(data.total)} tagged {data.tag}
				{:else}All {plural(data.total)}{/if}
			</h2>
			{#if data.results.length}
				<ul class="platform-grid">
					{#each data.results as project (project.id)}<li><ProjectCard {project} /></li>{/each}
				</ul>
			{:else}
				<p class="platform-row-empty">Nothing matched. <a href="/explore">Back to Explore</a></p>
			{/if}
			{#if data.pages > 1}
				<nav class="pages" aria-label="Pages">
					{#if data.page > 1}<a href={listQuery(data.page - 1)}><ArrowIcon direction="left" /> Newer</a>{/if}
					<span>Page {data.page} of {data.pages}</span>
					{#if data.page < data.pages}<a href={listQuery(data.page + 1)}>Older <ArrowIcon /></a>{/if}
				</nav>
			{/if}
		</section>
	{/if}
</div>

{#if cloud.length}
	<Dashes color="var(--light-blue)" />
	<section id="tags" class="tags flush-footer" aria-labelledby="tags-heading">
		<PageTitle tag="h2" id="tags-heading" text="Popular Tags" />
		<ul class="tag-cloud">
			{#each cloud as { tag, count, size, nudge } (tag)}
				<li style:--size={size} style:translate="0 {nudge}em">
					<a href="/explore?tag={encodeURIComponent(tag)}">
						{tag}<span class="visually-hidden"> ({plural(count)})</span>
					</a>
				</li>
			{/each}
		</ul>
		<Dashes />
	</section>
{/if}

<style>
	.explore-draft {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.75rem 1.5rem;
	}
	.explore-draft-card {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.1rem 1.25rem;
		max-width: min(32rem, 100%);
		padding: 0.85rem 1.25rem;
		border: 2px solid var(--ink);
		border-radius: var(--radius);
		background: #fff;
		box-shadow: 6px 6px 0 var(--navy);
		color: var(--ink);
		text-align: left;
		text-decoration: none;
	}
	.explore-draft-card strong {
		display: -webkit-box;
		overflow: hidden;
		font-family: var(--font-heading);
		font-weight: 400;
		line-height: 1.15;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
	}
	.explore-draft-label {
		grid-column: 1;
		color: rgb(0 0 0 / 55%);
		font-size: 0.875rem;
		font-weight: 700;
	}
	.explore-draft-arrow {
		grid-area: 1 / 2 / 3;
		font-size: 1.5rem;
		transition: translate 150ms;
	}
	@media (hover: hover) {
		.explore-draft-card:hover .explore-draft-arrow {
			translate: 0.25rem 0;
		}
	}
	.show-all {
		margin: 1rem 0 0;
		text-align: center;
	}
	.results {
		padding: 3rem 0 4rem;
	}
	.pages {
		display: flex;
		justify-content: center;
		gap: 1.5rem;
		margin-top: 2.5rem;
		font-size: 1.125rem;
	}
	.tags {
		margin-top: var(--dash-gap);
		padding: 3.75rem 1rem var(--dash-gap);
		background: var(--light-blue);
		text-align: center;
	}
	.tags > :global(.platform-dashes) {
		margin: 6rem -1rem 0;
	}
	.tags :global(.platform-page-title) {
		font-size: clamp(2.5rem, 4.4vw, 4rem);
	}
	.tag-cloud {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.25rem 1.5rem;
		max-width: 60rem;
		margin: 2.25rem auto 0;
		padding: 0;
		list-style: none;
	}
	.tag-cloud li {
		font-size: calc(var(--size) * 1rem);
	}
	.tag-cloud a {
		color: var(--blue);
		font-weight: 700;
		line-height: 1.1;
		text-decoration-thickness: 0.06em;
		text-underline-offset: 0.12em;
	}
	@media (width < 50rem) {
		.tag-cloud li {
			font-size: calc(var(--size) * 0.6rem);
		}
	}
</style>
