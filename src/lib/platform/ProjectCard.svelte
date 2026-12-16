<script lang="ts">
	import type { ProjectCard } from '#lib/server/projects.ts';

	let { project }: { project: ProjectCard } = $props();
</script>

<article class="platform-card">
	<a class="platform-card-link" href="/projects/{project.publicId}">
		<span class="platform-card-thumb">
			{#if project.thumbnailUrl}<img src={project.thumbnailUrl} alt="" loading="lazy" width="600" height="400" />{/if}
			{#if !project.approved}<span class="platform-card-draft">Draft</span>
			{:else if project.exampleBy}<span class="platform-card-draft platform-card-example">Example</span>{/if}
		</span>
		<h3 class="platform-card-title">{project.title}</h3>
	</a>
	{#if project.exampleBy}
		<p class="platform-card-authors">by {project.exampleBy}</p>
	{:else if project.authors.length}
		<p class="platform-card-authors">
			{#each project.authors as author, i (author.id)}{#if i > 0},
				{/if}<a href="/users/{author.username}">{author.username}</a>{/each}
		</p>
	{/if}
</article>
