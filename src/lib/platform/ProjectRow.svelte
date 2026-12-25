<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ProjectCard as Card } from '#lib/server/projects.ts';
	import ProjectCard from './ProjectCard.svelte';

	let {
		title,
		projects,
		empty = 'Nothing here yet.',
		id,
		after,
		emptyAction,
		showStatus = false
	}: {
		title: string;
		projects: Card[];
		empty?: string;
		id: string;
		after?: Snippet;
		emptyAction?: Snippet;
		showStatus?: boolean;
	} = $props();

	let track: HTMLUListElement | undefined = $state();
	let atStart = $state(true);
	let atEnd = $state(false);

	function update() {
		if (!track) return;
		atStart = track.scrollLeft <= 1;
		atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 1;
	}

	function page(direction: -1 | 1) {
		track?.scrollBy({ left: direction * track.clientWidth * 0.8, behavior: 'smooth' });
	}

	$effect(() => {
		update();
		const observer = new ResizeObserver(update);
		if (track) observer.observe(track);
		return () => observer.disconnect();
	});
</script>

<section class="row" aria-labelledby={id}>
	<h2 {id} class="platform-row-title">{title}{@render after?.()}</h2>
	{#if projects.length}
		<div class="platform-row-body">
			<button
				class="platform-row-arrow platform-row-arrow--left"
				type="button"
				disabled={atStart}
				onclick={() => page(-1)}
			>
				<svg viewBox="0 0 29 51" width="29" height="51" aria-hidden="true">
					<path
						d="M27.96 22.91a3.6 3.6 0 0 1 0 5.09L6.65 49.81C4.37 52.14.4 50.53.4 47.26V3.65C.4.38 4.37-1.23 6.65 1.1z"
						fill="currentColor"
					/>
				</svg>
				<span class="visually-hidden">Scroll {title} left</span>
			</button>
			<ul class="platform-row-track" bind:this={track} onscroll={update}>
				{#each projects as project (project.id)}<li><ProjectCard {project} {showStatus} /></li>{/each}
			</ul>
			<button
				class="platform-row-arrow platform-row-arrow--right"
				type="button"
				disabled={atEnd}
				onclick={() => page(1)}
			>
				<svg viewBox="0 0 29 51" width="29" height="51" aria-hidden="true">
					<path
						d="M27.96 22.91a3.6 3.6 0 0 1 0 5.09L6.65 49.81C4.37 52.14.4 50.53.4 47.26V3.65C.4.38 4.37-1.23 6.65 1.1z"
						fill="currentColor"
					/>
				</svg>
				<span class="visually-hidden">Scroll {title} right</span>
			</button>
		</div>
	{:else}
		<ul class="platform-row-track platform-row-ghost">
			<li>
				<div class="platform-card-thumb">
					{#if emptyAction}{@render emptyAction()}{:else}{empty}{/if}
				</div>
			</li>
			{#each [1, 2, 3] as i (i)}<li aria-hidden="true"><span class="platform-card-thumb"></span></li>{/each}
		</ul>
	{/if}
</section>
