<script lang="ts">
	import type { ProjectCard } from '#lib/server/projects.ts';

	let { project }: { project: ProjectCard } = $props();
</script>

<article class="card">
	<a class="card-link" href="/projects/{project.publicId}">
		<span class="card-thumb">
			{#if project.thumbnailUrl}<img src={project.thumbnailUrl} alt="" loading="lazy" width="600" height="400" />{/if}
			{#if !project.shipped}<span class="card-draft">Draft</span>
			{:else if project.exampleBy}<span class="card-draft card-example">Example</span>{/if}
		</span>
		<h3 class="card-title">{project.title}</h3>
	</a>
	{#if project.exampleBy}
		<p class="card-authors">by {project.exampleBy}</p>
	{:else if project.authors.length}
		<p class="card-authors">
			{#each project.authors as author, i (author.id)}{#if i > 0},
				{/if}<a href="/users/{author.username}">{author.username}</a>{/each}
		</p>
	{/if}
</article>
