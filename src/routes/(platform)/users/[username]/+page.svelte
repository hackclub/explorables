<script lang="ts">
	import EasternTime from '#lib/components/EasternTime.svelte';
	import '#lib/slack/styles/tokens.css';
	import '#lib/slack/styles/renderer.css';
	import BioField from '#lib/platform/BioField.svelte';
	import { enhance } from '$app/forms';
	import { BADGES } from '#lib/badges.ts';
	import Head from '#lib/components/Head.svelte';
	import AdminMenu from '#lib/platform/AdminMenu.svelte';
	import Avatar from '#lib/platform/Avatar.svelte';
	import Dashes from '#lib/platform/Dashes.svelte';
	import InlineEdit from '#lib/platform/InlineEdit.svelte';
	import NewProjectButton from '#lib/platform/NewProjectButton.svelte';
	import PlatformHeader from '#lib/platform/PlatformHeader.svelte';
	import ProjectRow from '#lib/platform/ProjectRow.svelte';
	import trailblazer from '#lib/assets/images/platform/badge-trailblazer.svg?raw';
	import flag from '#lib/assets/images/platform/icon-flag.svg?raw';
	import heart from '#lib/assets/images/platform/icon-heart.svg?raw';
	import ship from '#lib/assets/images/platform/icon-ship.svg?raw';
	import star from '#lib/assets/images/platform/icon-star.svg?raw';
	import { inlineSvg } from '#lib/inline-svg.ts';
	import { timeAgo } from '#lib/time-ago.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const user = $derived(data.user);
	const count = (list: unknown[]) => (list.length ? ` (${list.length})` : '');
	const VERBS = {
		liked: ['liked', heart],
		favorited: ['favorited', star],
		shipped: ['shipped', ship],
		joined: ['joined the Explorables Challenge!', flag]
	};
	const BADGE_ART = { trailblazer };
</script>

<Head title={user.username} />

<div class="platform-sky">
	<PlatformHeader />
	<div class="profile-head platform-page-width">
		<Avatar username={user.username} slackId={user.slackId} size="clamp(5rem, 9vw, 8.25rem)" />
		<div class="profile-text">
			<div class="profile-name-row">
				<InlineEdit
					class="profile-name"
					field="username"
					label="Username"
					value={user.username}
					editable={data.mine}
					heading
					maxlength={20}
					required
					failure={form}
				>
					<h1>{user.username}</h1>
				</InlineEdit>
				{#if user.badges.length}
					<ul class="profile-badges" aria-label="Badges">
						{#each user.badges as badge (badge)}
							<li>
								<button
									type="button"
									class="profile-badge"
									aria-label="{BADGES[badge].name}: {BADGES[badge].description}"
								>
									{@html inlineSvg(BADGE_ART[badge], 'profile-badge-art')}
									<span class="platform-help-text" aria-hidden="true">
										<strong>{BADGES[badge].name}</strong><br />{BADGES[badge].description}
									</span>
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
			<p class="profile-meta">Explorer | Joined {timeAgo(user.joinedAt)}</p>
			<InlineEdit
				class="profile-location"
				field="location"
				label="Location (public, optional)"
				trigger={user.location ? 'Edit location' : 'Add location'}
				value={user.location}
				editable={data.mine}
				inline
				maxlength={60}
				failure={form}
			>
				{#if user.location}<p>{user.location}</p>{/if}
			</InlineEdit>
		</div>
		<div class="profile-links">
			{#if user.slackId}
				<a class="platform-button" href="https://hackclub.slack.com/team/{user.slackId}" target="_blank" rel="noopener">
					Slack
				</a>
			{/if}
			{#if data.pioneer !== null}
				<AdminMenu open={Boolean(form && 'pioneer' in form)}>
					<form method="post" action="?/pioneer" use:enhance>
						<input type="hidden" name="on" value={String(!data.pioneer)} />
						<button>{data.pioneer ? 'Remove pioneer access' : 'Give pioneer access'}</button>
					</form>
				</AdminMenu>
			{/if}
		</div>
	</div>
</div>
<div class="platform-under-sky"><Dashes color="var(--light-blue)" /></div>

<div class="platform-page-width">
	<div class="boxes">
		<section class="box" aria-labelledby="about-heading">
			<h2 id="about-heading">About me</h2>
			<div class="box-body">
				<InlineEdit
					field="bio"
					label="Bio"
					trigger={user.bio ? 'Edit bio' : 'Add a bio'}
					value={user.bio}
					editable={data.mine}
					failure={form}
				>
					{#if user.bio}<div class="bio">{@html user.bioHtml}</div>
					{:else}<p>Nothing here yet.</p>{/if}
					{#snippet control(id, value, errorId)}
						<BioField
							{id}
							{value}
							blocks={value === user.bio ? user.bioBlocks : null}
							known={user.bioKnown}
							maxlength={500}
							describedby={errorId ?? `${id}-hint`}
							invalid={Boolean(errorId)}
						/>
						<span id="{id}-hint" class="platform-field-hint">Skip personal details like your school or full name</span>
					{/snippet}
				</InlineEdit>
			</div>
		</section>
		<section class="box" aria-labelledby="featured-heading">
			<h2 id="featured-heading">Featured project</h2>
			<div class="box-body">
				{#if data.featured}
					<a class="featured" href="/projects/{data.featured.publicId}">
						<span class="platform-card-thumb">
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
						<div class="platform-card-thumb empty-thumb">
							{#if data.mine}<NewProjectButton class="platform-button platform-button--small" label="New project" />
							{:else}Nothing shipped yet.{/if}
						</div>
					</div>
				{/if}
				{#if data.mine && data.featuredOptions.length}
					<InlineEdit
						class="featured-edit"
						field="featured"
						label="Featured project"
						value={data.featuredChoice}
						empty={false}
						trigger="Change featured project"
						failure={form}
					>
						{#snippet control(id, value, errorId)}
							<select
								{id}
								name="featured"
								{value}
								aria-invalid={Boolean(errorId) || undefined}
								aria-describedby={errorId}
							>
								<option value="">Your newest</option>
								{#each data.featuredOptions as project (project.publicId)}
									<option value={project.publicId}>{project.title}</option>
								{/each}
							</select>
						{/snippet}
					</InlineEdit>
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
						<span class="when">| {timeAgo(item.at)}</span>
					</li>
				{/each}
			</ul>
		</section>
	</div>

	<div class="platform-rows">
		<ProjectRow
			id="projects"
			title="{data.mine ? 'My' : 'Their'} projects{count(data.projects)}"
			projects={data.projects}
			empty="Nothing shipped yet."
		>
			{#snippet after()}
				{#if data.mine}<a class="profile-view-all" href="/projects">View all</a>{/if}
			{/snippet}
			{#snippet emptyAction()}
				{#if data.mine}<NewProjectButton
						class="platform-button platform-button--small"
						label="New project"
					/>{:else}Nothing shipped yet.{/if}
			{/snippet}
		</ProjectRow>
		<ProjectRow
			id="favorites"
			title="Favorite projects{count(data.favorites)}"
			projects={data.favorites}
			empty="No favorites yet."
		/>
		{#if data.every}
			<section class="every" aria-labelledby="every-heading">
				<h2 id="every-heading" class="platform-row-title">Every project{count(data.every)}</h2>
				{#if data.every.length}
					<ul class="every-list">
						{#each data.every as project (project.publicId)}
							<li>
								<p class="every-title">
									<a href="/projects/{project.publicId}?review=true">{project.title}</a>
									<span>{project.status}</span>
								</p>
								<ol class="every-history">
									{#each project.history as event, i (i)}
										<li>
											{event.label}{event.detail ? ` (${event.detail})` : ''}
											<span><EasternTime at={event.at} /></span>
										</li>
									{/each}
								</ol>
							</li>
						{/each}
					</ul>
				{:else}
					<p>None.</p>
				{/if}
			</section>
		{/if}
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
		min-width: min(15rem, 100%);
	}
	.profile-name-row {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 0.25rem 0.75rem;
		margin-bottom: 0.25rem;
		font-size: clamp(2.25rem, 3.3vw, 3rem);
		line-height: 1.1;
	}
	.profile-name-row:has(:global(details[open])) .profile-badges {
		display: none;
	}
	h1 {
		min-width: 0;
		margin: 0;
		font-family: var(--font-heading);
		font-size: clamp(2.25rem, 3.3vw, 3rem);
		font-weight: 400;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}
	.profile-text :global(.profile-name) {
		flex: 0 1 auto;
	}
	.profile-text :global(.profile-name:has(> details[open])) {
		flex-basis: 100%;
	}
	.profile-text :global(.profile-location) {
		--location-line: calc(clamp(1.125rem, 1.7vw, 1.5rem) * 1.5);
		margin: 0.35rem 0;
		font-size: clamp(1.125rem, 1.7vw, 1.5rem);
		container-type: inline-size;
	}
	.profile-text :global(.profile-location p) {
		margin: 0;
	}
	.profile-text :global(.profile-location .inline-edit-add) {
		font-size: 1.125rem;
		/* the button keeps its 2.5rem click target but hangs into the margins, so its row is exactly one location line */
		margin-block: calc((var(--location-line) - 2.5rem) / 2);
	}
	/* when there's room, keep Save and Cancel beside the location instead of dropping them below */
	@container (min-width: 30rem) {
		.profile-text :global(.profile-location.inline-edit--inline form) {
			flex-wrap: nowrap;
		}
		.profile-text :global(.profile-location.inline-edit--inline .platform-field) {
			flex: 1 1 0;
			max-width: none;
		}
	}
	/* once they drop below, don't let them overhang the line above */
	@container (width < 30rem) {
		.profile-text :global(.profile-location.inline-edit--inline .platform-actions) {
			margin-top: 0.35rem;
		}
	}
	.profile-text p {
		margin: 0.35rem 0;
		font-size: clamp(1.125rem, 1.7vw, 1.5rem);
		overflow-wrap: anywhere;
	}
	.profile-badges {
		--badge: 2.25rem;
		display: flex;
		flex: none;
		gap: 0.25rem;
		margin: calc((1lh - var(--badge)) / 2) 0;
		padding: 0;
		list-style: none;
		font-family: var(--font-body);
	}
	.profile-badge {
		position: relative;
		display: grid;
		place-items: center;
		width: var(--badge);
		height: var(--badge);
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		color: inherit;
		font: inherit;
		cursor: default;
	}
	.profile-badge:focus-visible {
		outline: 3px solid var(--sky-blue);
		outline-offset: 2px;
	}
	.profile-badge :global(.profile-badge-art) {
		width: 100%;
		height: 100%;
		transition: scale var(--spring-duration) var(--spring);
	}
	.profile-badge:is(:hover, :focus-visible) :global(.profile-badge-art) {
		scale: 1.12;
	}
	.profile-badge:is(:hover, :focus-visible) :global(.platform-help-text) {
		display: block;
		text-align: center;
	}
	@media (prefers-reduced-motion: reduce) {
		.profile-badge :global(.profile-badge-art) {
			transition: none;
		}
	}
	.profile-links {
		display: flex;
		align-items: center;
		gap: 2rem;
	}
	.profile-view-all {
		margin-left: 0.75rem;
		font: 700 1rem var(--font-body);
		white-space: nowrap;
	}
	.boxes {
		display: grid;
		grid-template-columns: 1fr 1.35fr 1fr;
		gap: 1.25rem;
		padding-top: 3rem;
	}
	.every-list {
		display: grid;
		gap: 0.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.every-list > li {
		padding: 0.6rem 0.9rem;
		border-radius: var(--radius);
		background: #fff;
	}
	.every-title {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.75rem;
		margin: 0 0 0.3rem;
		font-weight: 700;
	}
	.every-title span,
	.every-history span {
		color: rgb(0 0 0 / 55%);
		font-weight: 400;
	}
	.every-history {
		display: flex;
		flex-wrap: wrap;
		gap: 0.15rem 1rem;
		margin: 0;
		padding: 0;
		font-size: 0.875rem;
		list-style: none;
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
	.box-body :global(.featured-edit) {
		margin-top: 0.75rem;
	}
	.box-body :global(.platform-field-hint) {
		color: rgb(255 255 255 / 80%);
	}
	.bio {
		overflow-wrap: anywhere;
	}
	.bio :global(:is(.p-block_kit_renderer, .p-rich_text_block, .p-section_block)) {
		color: inherit;
		font-family: inherit;
		font-size: inherit;
		line-height: inherit;
	}
	/* on the blue box, so lighter than the comments' pills */
	.bio :global(:is(.c-member_slug--link, .p-rich_text_slug)) {
		background: rgb(255 255 255 / 20%);
		color: inherit;
		font-weight: 600;
		text-decoration: none;
	}
	.bio :global(.c-mrkdwn__code) {
		background: rgb(255 255 255 / 15%);
		border-color: rgb(255 255 255 / 30%);
		color: inherit;
		font-size: 0.8em;
	}
	.bio :global(a.c-member_slug--link:hover) {
		background: rgb(255 255 255 / 30%);
		text-decoration: none;
	}
	.bio :global(a.c-link:has(> .p-rich_text_slug)) {
		text-decoration: none;
	}
	.bio :global(a.c-link:not(.c-member_slug, :has(> .p-rich_text_slug))) {
		color: inherit;
		text-decoration: underline;
		text-underline-offset: 0.15em;
	}
	.featured {
		display: grid;
		gap: 0.75rem;
		text-decoration: none;
	}
	.featured .platform-card-thumb {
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
