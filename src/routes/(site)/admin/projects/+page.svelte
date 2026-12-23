<script lang="ts">
	import EasternTime from '#lib/components/EasternTime.svelte';
	import Head from '#lib/components/Head.svelte';
	import FlagPill from '#lib/platform/FlagPill.svelte';
	import { linkWith } from '#lib/links.ts';
	import { page } from '$app/state';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const filters = $derived(data.filters);
	const submit = (event: Event) => (event.currentTarget as HTMLSelectElement).form?.requestSubmit();
</script>

<Head title="Projects" />
<h1>Projects</h1>
<nav class="admin-tabs" aria-label="Projects">
	{#each data.tabs as tab (tab.key)}
		<a
			href={linkWith(page.url, { show: tab.key, sort: null })}
			aria-current={filters.tab === tab.key ? 'page' : undefined}
		>
			{tab.label}
		</a>
	{/each}
</nav>

<form class="review-filters" method="get">
	<input type="hidden" name="show" value={filters.tab} />
	{#if filters.ids.length}<input type="hidden" name="ids" value={filters.ids.join(',')} />{/if}
	<label class="review-search">
		<span>Search</span>
		<input name="q" type="search" value={filters.q} />
	</label>
	<label>
		<span>Flag</span>
		<select name="has" value={filters.has} onchange={submit}>
			<option value="">Any</option>
			<option value={data.unflagged}>No flags</option>
			{#each data.flags as flag (flag)}<option value={flag}>{flag}</option>{/each}
		</select>
	</label>
	<label>
		<span>Without</span>
		<select name="lacks" value={filters.lacks} onchange={submit}>
			<option value="">Nothing</option>
			{#each data.flags as flag (flag)}<option value={flag}>{flag}</option>{/each}
		</select>
	</label>
	<label>
		<span>Sort</span>
		<select name="sort" value={filters.sort} onchange={submit}>
			<option value="newest">Newest</option>
			<option value="oldest">Oldest</option>
		</select>
	</label>
	<button>Search</button>
</form>

{#if data.projects.length === 0}
	<p>None.</p>
{:else}
	<ul class="review-rows">
		{#each data.projects as project (project.publicId)}
			<li>
				<a class="review-row" href={linkWith(page.url, { review: 'true' }, `/projects/${project.publicId}`)}>
					<span class="review-thumb">
						{#if project.thumbnailUrl}<img
								src={project.thumbnailUrl}
								alt=""
								width="120"
								height="80"
								loading="lazy"
							/>{/if}
					</span>
					<span class="review-main">
						<strong class="review-title">{project.title}</strong>
						<span class="review-meta">
							{project.authors.map((author) => author.username).join(', ')}
							· <EasternTime at={project.at} />
							{#if project.hoursSpent != null}· {project.hoursSpent}h claimed{/if}
							{#if project.decision === 'approved'}· {project.tokens} tokens{:else if project.decision === 'sent_back'}·
								sent back{/if}
						</span>
					</span>
					{#if project.flags.length}
						<span class="review-flags">
							{#each project.flags as flag (flag.id)}<FlagPill {flag} />{/each}
						</span>
					{/if}
				</a>
			</li>
		{/each}
	</ul>
	<p class="review-count">
		{data.projects.length >= data.limit ? `First ${data.limit}` : data.projects.length} shown
		{#if filters.ids.length}· <a href={linkWith(page.url, { ids: null })}>Show all</a>{/if}
	</p>
{/if}

<style>
	.review-filters {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 0.5rem 0.75rem;
		margin-bottom: 1rem;
	}
	.review-filters label {
		display: grid;
		gap: 0.15rem;
		margin: 0;
		font-size: 0.8125rem;
		font-weight: 700;
	}
	.review-search {
		flex: 1 1 16rem;
	}
	.review-filters :is(input, select, button) {
		height: 2rem;
		padding: 0 0.5rem;
		border: 1px solid #8aa3bd;
		border-radius: 0.4rem;
		background: #fff;
		font: inherit;
		font-size: 0.875rem;
		font-weight: 400;
	}
	.review-filters button {
		padding-inline: 0.9rem;
		box-shadow: none;
		color: inherit;
		font-weight: 700;
		cursor: pointer;
	}
	.review-rows {
		display: grid;
		gap: 0.375rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.review-row {
		display: grid;
		grid-template-columns: 4.5rem minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.75rem;
		padding: 0.375rem 0.75rem 0.375rem 0.375rem;
		border-radius: 0.6rem;
		background: #fff;
		color: inherit;
		text-decoration: none;
	}
	.review-row:hover {
		background: var(--light-blue);
	}
	.review-thumb {
		overflow: hidden;
		aspect-ratio: 3 / 2;
		border-radius: 0.35rem;
		background: color-mix(in srgb, var(--ink) 8%, #fff);
	}
	.review-thumb img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.review-main {
		display: grid;
		gap: 0.15rem;
		min-width: 0;
	}
	.review-title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.review-meta {
		color: rgb(0 0 0 / 60%);
		font-size: 0.8125rem;
	}
	.review-flags {
		display: flex;
		flex-wrap: wrap;
		justify-content: end;
		gap: 0.25rem;
		max-width: 22rem;
	}
	.review-count {
		margin-top: 0.75rem;
		color: rgb(0 0 0 / 60%);
		font-size: 0.875rem;
	}
	@media (max-width: 40rem) {
		.review-row {
			grid-template-columns: 4.5rem minmax(0, 1fr);
		}
		.review-flags {
			grid-column: 2;
			justify-content: start;
		}
	}
</style>
