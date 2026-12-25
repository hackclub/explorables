<script lang="ts">
	import type { ProjectCard } from '#lib/server/projects.ts';

	let {
		project,
		showStatus = false
	}: {
		project: ProjectCard;
		showStatus?: boolean;
	} = $props();

	const statusLabels = {
		draft: 'Draft',
		pending: 'Under review',
		sent_back: 'Sent back',
		approved: 'Approved'
	};
</script>

<article class="platform-card">
	<a class="platform-card-link" href="/projects/{project.publicId}">
		<span class="platform-card-thumb">
			{#if project.thumbnailUrl}<img src={project.thumbnailUrl} alt="" loading="lazy" width="600" height="400" />{/if}
			{#if project.exampleBy}
				<span class="platform-card-draft platform-card-example">Example</span>
			{:else if showStatus || project.status !== 'approved'}
				<span class="platform-card-draft">{statusLabels[project.status]}</span>
			{/if}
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
