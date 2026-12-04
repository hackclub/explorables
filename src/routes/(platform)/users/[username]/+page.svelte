<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import Avatar from '#lib/platform/Avatar.svelte';
	import Dashes from '#lib/platform/Dashes.svelte';
	import PlatformHeader from '#lib/platform/PlatformHeader.svelte';
	import ProjectRow from '#lib/platform/ProjectRow.svelte';
	import flag from '#lib/assets/images/platform/icon-flag.svg?raw';
	import heart from '#lib/assets/images/platform/icon-heart.svg?raw';
	import ship from '#lib/assets/images/platform/icon-ship.svg?raw';
	import star from '#lib/assets/images/platform/icon-star.svg?raw';
	import { inlineSvg } from '#lib/inline-svg.ts';
	import { timeAgo } from '#lib/time-ago.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const user = $derived(data.user);
	const count = (list: unknown[]) => (list.length ? ` (${list.length})` : '');
	const VERBS = {
		liked: ['liked', heart],
		favorited: ['favorited', star],
		shipped: ['shipped', ship],
		joined: ['joined the Explorables Challenge!', flag]
	};
</script>

<Head title={user.username} />

<div class="sky">
	<PlatformHeader />
	<div class="profile-head page-width">
		<Avatar username={user.username} slackId={user.slackId} size="clamp(5rem, 9vw, 8.25rem)" />
		<div class="profile-text">
			<h1>{user.username}</h1>
			<p>Explorer | Joined {timeAgo(user.joinedAt)}</p>
			{#if user.location}<p>{user.location}</p>{/if}
		</div>
		<div class="profile-links">
			{#if data.mine}<a class="edit" href="/settings">Edit profile</a>{/if}
			{#if user.slackId}
				<a class="button" href="https://hackclub.slack.com/team/{user.slackId}" target="_blank" rel="noopener">
					Slack
				</a>
			{/if}
		</div>
	</div>
</div>
<div class="under-sky"><Dashes color="var(--light-blue)" /></div>

<div class="page-width">
	<div class="boxes">
		<section class="box" aria-labelledby="about-heading">
			<h2 id="about-heading">About me</h2>
			<div class="box-body">
				{#if user.bio}<p class="bio">{user.bio}</p>
				{:else if data.mine}<p><a href="/settings">Add a bio</a></p>
				{:else}<p>Nothing here yet.</p>{/if}
			</div>
		</section>
		<section class="box" aria-labelledby="featured-heading">
			<h2 id="featured-heading">Featured project</h2>
			<div class="box-body">
				{#if data.featured}
					<a class="featured" href="/projects/{data.featured.publicId}">
						<span class="card-thumb">
							{#if data.featured.thumbnailUrl}<img
									src={data.featured.thumbnailUrl}
									alt=""
									width="600"
									height="400"
								/>{/if}
						</span>
						<strong>{data.featured.title}</strong>
					</a>
				{:else}
					<div class="featured">
						<span class="card-thumb empty-thumb">
							{#if data.mine}<a class="button button--small" href="/projects/new">New project</a>
							{:else}Nothing shipped yet.{/if}
						</span>
					</div>
				{/if}
			</div>
		</section>
		<section class="box" aria-labelledby="activity-heading">
			<h2 id="activity-heading">What I've been doing</h2>
			<ul class="box-body activity">
				{#each data.activity as item, i (i)}
					<li>
						{@html inlineSvg(VERBS[item.kind][1], 'activity-icon')}
						<strong>{user.username}</strong>
						{VERBS[item.kind][0]}
						{#if item.project}<a href="/projects/{item.project.publicId}">{item.project.title}</a>{/if}
						<span class="when">&middot; {timeAgo(item.at)}</span>
					</li>
				{/each}
			</ul>
		</section>
	</div>

	<div class="rows">
		<ProjectRow
			id="projects"
			title="{data.mine ? 'My' : 'Their'} projects{count(data.projects)}"
			projects={data.projects}
			empty="Nothing shipped yet."
		>
			{#snippet emptyAction()}
				{#if data.mine}<a class="button button--small" href="/projects/new">New project</a>{:else}Nothing shipped yet.{/if}
			{/snippet}
		</ProjectRow>
		<ProjectRow
			id="favorites"
			title="Favorite projects{count(data.favorites)}"
			projects={data.favorites}
			empty="No favorites yet."
		/>
	</div>
</div>

<style>
	.profile-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 1rem 1.5rem;
		padding: 2rem 0 2.5rem;
	}
	.profile-text {
		flex: 1;
	}
	h1 {
		margin: 0 0 0.25rem;
		font-family: var(--font-heading);
		font-size: clamp(2.25rem, 3.3vw, 3rem);
		font-weight: 400;
		line-height: 1.1;
	}
	.profile-text p {
		margin: 0;
		font-size: clamp(1.125rem, 1.7vw, 1.5rem);
	}
	.profile-links {
		display: flex;
		align-items: center;
		gap: 2rem;
	}
	.edit {
		margin: -0.5rem -0.75rem;
		padding: 0.5rem 0.75rem;
		color: var(--magenta);
		font-size: clamp(1.125rem, 1.7vw, 1.5rem);
		font-weight: 700;
		text-decoration: none;
	}
	.boxes {
		display: grid;
		grid-template-columns: 1fr 1.35fr 1fr;
		gap: 1.25rem;
		padding-top: 3rem;
	}
	.box {
		display: flex;
		flex-direction: column;
	}
	.box h2 {
		position: relative;
		z-index: 1;
		margin: 0 0 -0.3em 0.25em;
		color: #fff;
		font-family: var(--font-heading);
		font-size: clamp(1.5rem, 2.25vw, 2rem);
		font-weight: 400;
		line-height: 1;
		-webkit-text-stroke: 0.2em var(--blue);
		paint-order: stroke fill;
	}
	.box-body {
		flex: 1;
		min-height: 14rem;
		margin: 0;
		padding: 1.5rem 1.5rem 1.25rem;
		border-radius: 0.75rem;
		background: var(--blue);
		color: #fff;
		font-size: 1.25rem;
	}
	.box-body p {
		margin: 0;
	}
	.bio {
		white-space: pre-line;
	}
	.featured {
		display: grid;
		gap: 0.75rem;
		text-decoration: none;
	}
	.featured .card-thumb {
		border-color: var(--navy);
	}
	.activity {
		display: grid;
		align-content: start;
		gap: 0.75rem;
		list-style: none;
		font-size: 0.9375rem;
		line-height: 1.3;
	}
	.activity li {
		position: relative;
		padding-left: 2rem;
	}
	.activity :global(.activity-icon) {
		position: absolute;
		top: 0.1rem;
		left: 0;
		width: 1.375rem;
		height: auto;
	}
	.when {
		opacity: 0.7;
		white-space: nowrap;
	}
	.empty-thumb {
		display: grid;
		place-items: center;
		border-color: transparent;
		background: rgb(255 255 255 / 15%);
	}
	@media (width < 50rem) {
		.boxes {
			grid-template-columns: 1fr;
		}
	}
</style>
