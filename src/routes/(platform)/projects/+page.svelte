<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import PageHero from '#lib/platform/PageHero.svelte';
	import ProjectCard from '#lib/platform/ProjectCard.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Head title="My projects" />

<PageHero title="My projects" color="var(--magenta)">
	<p><a class="button" href="/projects/new">New project</a></p>
</PageHero>

<div class="page-width mine">
	{#if data.projects.length}
		<ul class="grid">
			{#each data.projects as project (project.id)}<li><ProjectCard {project} /></li>{/each}
		</ul>
	{:else}
		<p class="row-empty">Nothing yet.</p>
	{/if}
</div>

<style>
	.mine {
		padding: 3rem 0 4rem;
	}
	.mine .row-empty {
		text-align: center;
	}
</style>
