<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import NewProjectButton from '#lib/platform/NewProjectButton.svelte';
	import PageHero from '#lib/platform/PageHero.svelte';
	import ProjectCard from '#lib/platform/ProjectCard.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Head title="My projects" />

<PageHero title="My projects" color="var(--magenta)">
	<div class="platform-sky-lead"><NewProjectButton class="platform-button" label="New project" /></div>
</PageHero>

<div class="platform-page-width mine">
	{#if data.projects.length}
		<ul class="platform-grid">
			{#each data.projects as project (project.id)}<li><ProjectCard {project} showStatus /></li>{/each}
		</ul>
	{:else}
		<p class="platform-row-empty">Nothing yet.</p>
	{/if}
</div>

<style>
	.mine {
		padding: 3rem 0 4rem;
	}
	.mine .platform-row-empty {
		text-align: center;
	}
</style>
