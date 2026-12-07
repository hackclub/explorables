<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';
	import { applyAction, enhance } from '$app/forms';
	import Head from '#lib/components/Head.svelte';
	import Avatar from '#lib/platform/Avatar.svelte';
	import Comments from '#lib/platform/Comments.svelte';
	import InlineEdit, { openEditor } from '#lib/platform/InlineEdit.svelte';
	import PlatformHeader from '#lib/platform/PlatformHeader.svelte';
	import ProjectCard from '#lib/platform/ProjectCard.svelte';
	import TagPicker from '#lib/platform/TagPicker.svelte';
	import { shrinkThumbnail } from '#lib/platform/thumbnail.ts';
	import { PROJECT_MAX } from '#lib/project-form.ts';
	import check from '#lib/assets/images/platform/icon-check.svg?raw';
	import eye from '#lib/assets/images/platform/icon-eye.svg?raw';
	import heart from '#lib/assets/images/platform/icon-heart.svg?raw';
	import star from '#lib/assets/images/platform/icon-star.svg?raw';
	import { inlineSvg } from '#lib/inline-svg.ts';
	import { burst, HEART_PATH, STAR_PATH } from '#lib/particles.ts';
	import type { SubmitFunction } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const project = $derived(data.project);
	const failure = $derived(form?.field && form.problem ? form : undefined);
	const readyToShip = $derived(project.playUrl && project.sourceUrl && project.thumbnailUrl);
	const toShip = $derived([
		['play_url', 'Play link', project.playUrl],
		['source_url', 'Source link', project.sourceUrl],
		['thumbnail', 'Thumbnail', project.thumbnailUrl]
	] as const);
	const sideThumb = $derived(project.thumbnailUrl && (project.embed || !project.playUrl));
	const jump = (field: string) => (event: MouseEvent) => {
		event.preventDefault();
		openEditor(field);
	};
	let preview = $state<string | null>(null);
	const resize = shrinkThumbnail((url) => (preview = url));

	const REACTIONS = {
		like: { icon: heart, on: 'likes, liked by you', off: 'likes, like it' },
		favorite: { icon: star, on: 'favorites, in your favorites', off: 'favorites, add to your favorites' }
	};
	const COLORS = { like: ['#e11970', '#ff4f93', '#ff8fbd'], favorite: ['#2b70c9', '#5a9be8', '#8fc1f5'] };
	const SHAPES = { like: HEART_PATH, favorite: STAR_PATH };
	let reactions = $derived({
		like: { on: project.liked, count: project.likes },
		favorite: { on: project.favorited, count: project.favorites }
	});
	let pops = $state({ like: 0, favorite: 0 });
	let particles: (ReturnType<typeof burst>[number] & { id: number; kind: 'like' | 'favorite'; color: string })[] =
		$state([]);
	let nextParticle = 0;
	function pop(kind: 'like' | 'favorite') {
		pops[kind]++;
		if (prefersReducedMotion.current) return;
		for (const particle of burst(9, 0.55)) {
			particles.push({ ...particle, id: nextParticle++, kind, color: COLORS[kind][particle.k % 3] });
		}
	}
	let copied = $state(false);
	async function copyInvite() {
		if (!data.team) return;
		await navigator.clipboard.writeText(data.team.invite);
		copied = true;
		setTimeout(() => (copied = false), 2000);
	}
	const keep: SubmitFunction =
		() =>
		({ update }) =>
			update({ reset: false });
	const host = $derived(URL.parse(project.playUrl)?.hostname.replace(/^www\./, ''));

	let frame: HTMLIFrameElement | undefined = $state();
	// assumed until hydration says otherwise, so the button doesn't pop in on most browsers
	let canFullscreen = $state(true);

	$effect(() => {
		canFullscreen = document.fullscreenEnabled;
	});

	// keyed on the id alone, so a like (which reloads the data) isn't a second visit
	const tracked = $derived(project.shippedAt && !data.mine ? project.publicId : null);

	// counts this visit, then adds the seconds the page spends visible
	$effect(() => {
		if (tracked === null) return;
		const endpoint = `/projects/${tracked}/view`;
		let view: string | null = null;
		let since = document.visibilityState === 'visible' ? Date.now() : null;
		const send = (body: object) =>
			fetch(endpoint, { method: 'POST', body: JSON.stringify(body), keepalive: true }).then((r) => r.json());
		const flush = () => {
			if (!view || since === null) return;
			const seconds = (Date.now() - since) / 1000;
			since = document.visibilityState === 'visible' ? Date.now() : null;
			if (seconds >= 1) send({ view, seconds }).catch(() => {});
		};
		send({}).then(
			(r) => (view = r.view),
			() => {}
		);
		const timer = setInterval(flush, 15_000);
		const visibility = () => {
			if (document.visibilityState === 'visible') since ??= Date.now();
			else flush();
		};
		document.addEventListener('visibilitychange', visibility);
		return () => {
			flush();
			clearInterval(timer);
			document.removeEventListener('visibilitychange', visibility);
		};
	});
</script>

{#snippet reaction(kind: 'like' | 'favorite')}
	{@const r = reactions[kind]}
	<form
		method="post"
		action="?/{kind}"
		use:enhance={() => {
			const before = reactions;
			const on = !r.on;
			reactions = { ...reactions, [kind]: { on, count: r.count + (on ? 1 : -1) } };
			if (on) pop(kind);
			// no reload on success, so nothing else on the page changes
			return async ({ result }) => {
				if (result.type === 'success') return;
				reactions = before;
				await applyAction(result);
			};
		}}
	>
		<input type="hidden" name="on" value={String(!r.on)} />
		<button class="stat stat--{kind}" aria-pressed={r.on}>
			{#key pops[kind]}
				<span class={['stat-art', { popped: pops[kind] > 0 }]}>
					{@html inlineSvg(REACTIONS[kind].icon, 'stat-icon')}
				</span>
			{/key}
			{#each particles.filter((p) => p.kind === kind) as particle (particle.id)}
				<svg
					class="particle"
					viewBox="0 0 24 24"
					aria-hidden="true"
					style:--dx="{particle.dx}px"
					style:--dy="{particle.dy}px"
					style:--spin="{particle.spin}deg"
					style:--size="{particle.size}px"
					style:--delay="{particle.delay}ms"
					style:--time="{particle.time}ms"
					style:color={particle.color}
					onanimationend={() => (particles = particles.filter((p) => p.id !== particle.id))}
				>
					<path d={SHAPES[kind]} fill="currentColor" />
				</svg>
			{/each}
			{r.count}{' '}<span class="visually-hidden">{r.on ? REACTIONS[kind].on : REACTIONS[kind].off}</span>
		</button>
	</form>
{/snippet}

<Head title={project.title} description={project.description.slice(0, 200) || undefined} />

<div class="sky project-top"><PlatformHeader /></div>

<div class="theater" class:empty-theater={!project.playUrl}>
	{#if !project.playUrl}
		<div class="link-out"><p class="no-play">No play link yet</p></div>
	{:else if project.embed}
		<iframe
			bind:this={frame}
			src={project.playUrl}
			title={project.title}
			sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-pointer-lock"
			allow="fullscreen; autoplay; gamepad; clipboard-write; accelerometer; gyroscope"
			allowfullscreen
			referrerpolicy="strict-origin-when-cross-origin"
		></iframe>
	{:else}
		<div class="link-out">
			{#if project.thumbnailUrl}<img src={project.thumbnailUrl} alt="" width="1200" height="800" />{/if}
			<a class="button" href={project.playUrl} target="_blank" rel="noopener">Play on {host} &nearr;</a>
		</div>
	{/if}
</div>

<div class="project page-width">
	<div class="project-main">
		<InlineEdit
			class="project-title"
			field="title"
			label="Title"
			value={project.title}
			editable={data.canEdit}
			heading
			maxlength={PROJECT_MAX.title}
			required
			{failure}
		>
			<h1>{project.title}</h1>
		</InlineEdit>
		{#if !project.shippedAt}
			<div class="draft">
				<div class="draft-row">
					<p role="status">
						<strong>Draft.</strong> Only {project.authors.length > 1 ? 'your team' : 'you'} can see it.
					</p>
					{#if readyToShip && data.canEdit}
						<form method="post" action="?/ship" use:enhance>
							<button class="button button--small">Ship it!</button>
						</form>
					{/if}
				</div>
				{#if data.canEdit}
					<div class="to-ship">
						<h2 id="to-ship-heading">To ship</h2>
						<ul aria-labelledby="to-ship-heading">
							{#each toShip as [field, label, done] (field)}
								<li>
									<a class={{ done }} href="#edit-{field}" onclick={jump(field)}>
										<span class="to-ship-mark">
											{#if done}{@html inlineSvg(check, 'to-ship-check')}{/if}
										</span>
										{label}<span class="visually-hidden">{done ? ', done' : ''}</span>
									</a>
								</li>
							{/each}
						</ul>
					</div>
				{/if}
				{#if form?.shipProblem}<p class="field-error" role="alert">{form.shipProblem}</p>{/if}
			</div>
		{/if}
		{#snippet teamPanel()}
			{#if data.team}
				{@const team = data.team}
				{@const full = project.authors.length >= team.max}
				<section class="team" aria-labelledby="team-heading">
					<h2 id="team-heading">Team <span>({project.authors.length} of {team.max})</span></h2>
					<ul class="team-members">
						{#each project.authors as author (author.id)}
							{@const me = author.username === data.me?.username}
							<li>
								<Avatar username={author.username} slackId={author.slackId} size="1.75rem" />
								<span><a href="/users/{author.username}">{author.username}</a>{me ? ' (you)' : ''}</span>
								{#if me && project.authors.length > 1}
									<form method="post" action="?/leave" use:enhance={keep}>
										<button class="team-action">Leave</button>
									</form>
								{:else if !me && team.madeIt && author.id !== project.createdBy}
									<form method="post" action="?/remove" use:enhance={keep}>
										<input type="hidden" name="member" value={author.id} />
										<button class="team-action">Remove</button>
									</form>
								{/if}
							</li>
						{/each}
					</ul>
					{#if full}
						<p class="team-note">Your team is full.</p>
					{:else}
						<label class="team-note" for="invite-link">Building it with friends? Send them this link.</label>
						<div class="team-invite">
							<input
								id="invite-link"
								type="text"
								value={team.invite}
								readonly
								onfocus={(e) => e.currentTarget.select()}
							/>
							<button type="button" class="button button--small" onclick={copyInvite}>
								{copied ? 'Copied!' : 'Copy'}
							</button>
						</div>
						<form class="team-reset" method="post" action="?/resetInvite" use:enhance={keep}>
							<button class="team-action">Reset link</button>
						</form>
					{/if}
					{#if form?.team}<p class="team-note" role="status">{form.team}</p>{/if}
				</section>
			{/if}
		{/snippet}
		{#if project.exampleBy}
			<p class="example-by"><strong>Example</strong> by {project.exampleBy}</p>
		{:else if !data.team}
			<ul class="authors">
				{#each project.authors as author (author.id)}
					<li>
						<Avatar username={author.username} slackId={author.slackId} size="2.25rem" /><a
							href="/users/{author.username}"
						>
							{author.username}
						</a>
					</li>
				{/each}
			</ul>
		{/if}
		<div class="project-details">
			<InlineEdit
				class="project-description"
				field="description"
				label="Description"
				type="textarea"
				value={project.description}
				editable={data.canEdit}
				maxlength={PROJECT_MAX.description}
				{failure}
			>
				{#if project.description}<p class="description">{project.description}</p>{/if}
			</InlineEdit>
			<InlineEdit field="tags" label="Tags" value={project.tags.join(', ')} editable={data.canEdit} {failure}>
				{#if project.tags.length}
					<ul class="tags">
						{#each project.tags as tag (tag)}<li><a href="/explore?tag={encodeURIComponent(tag)}">#{tag}</a></li>{/each}
					</ul>
				{/if}
				{#snippet control(id, value, errorId)}
					<TagPicker {id} {value} suggestions={data.suggestions} invalid={Boolean(errorId)} describedby={errorId} />
				{/snippet}
			</InlineEdit>
		</div>
		{@render teamPanel()}

		{#if project.shippedAt}
			<div class="stats">
				{@render reaction('like')}
				{@render reaction('favorite')}
				<p class="stat">
					{@html inlineSvg(eye, 'stat-icon')}
					{project.views}{' '}<span class="visually-hidden">views</span>
				</p>
			</div>
		{/if}
		{#if data.comments}
			{#key project.publicId}
				<Comments publicId={project.publicId} initial={data.comments} slack={data.slack} />
			{/key}
		{/if}
	</div>

	<aside class="project-side">
		<div class={['links', { editable: data.canEdit }]}>
			{#if project.playUrl && project.embed && canFullscreen}
				<button type="button" class="button button--small button--quiet" onclick={() => frame?.requestFullscreen()}>
					Fullscreen
				</button>
			{/if}
			<InlineEdit
				class="link-edit"
				field="play_url"
				label="Play link"
				type="url"
				value={project.playUrl}
				editable={data.canEdit}
				maxlength={PROJECT_MAX.play_url}
				required={Boolean(project.shippedAt)}
				{failure}
			>
				{#if project.playUrl}<a
						class="button button--small button--quiet"
						href={project.playUrl}
						target="_blank"
						rel="noopener"
					>
						Open in new tab
					</a>{/if}
			</InlineEdit>
			<InlineEdit
				class="link-edit"
				field="source_url"
				label="Source link"
				type="url"
				value={project.sourceUrl}
				editable={data.canEdit}
				maxlength={PROJECT_MAX.source_url}
				required={Boolean(project.shippedAt)}
				{failure}
			>
				{#if project.sourceUrl}<a
						class="button button--small button--quiet"
						href={project.sourceUrl}
						target="_blank"
						rel="noopener"
					>
						View source code
					</a>{/if}
			</InlineEdit>
			{#snippet thumb()}
				<span class="card-thumb">
					<img src={project.thumbnailUrl} alt="Project thumbnail" width="600" height="400" />
				</span>
			{/snippet}
			<InlineEdit
				field="thumbnail"
				label="Thumbnail"
				value={project.thumbnailUrl ?? ''}
				editable={data.canEdit}
				trigger={!sideThumb && project.thumbnailUrl ? 'Replace thumbnail' : undefined}
				children={sideThumb ? thumb : undefined}
				{failure}
			>
				{#snippet control(id, _value, errorId)}
					{#if preview}<span class="thumb-preview card-thumb">
							<img src={preview} alt="Thumbnail preview" width="600" height="400" />
						</span>{/if}
					<input
						{id}
						name="thumbnail"
						type="file"
						accept="image/png,image/jpeg,image/webp,image/gif"
						required
						aria-invalid={Boolean(errorId) || undefined}
						aria-describedby={errorId}
						{@attach resize}
					/>
				{/snippet}
			</InlineEdit>
			{#if data.isAdmin}
				<details class="admin" open={Boolean(form?.recheck || form?.slack)}>
					<summary>Admin</summary>
					<div class="admin-menu">
						<form
							method="post"
							action="?/recheck"
							use:enhance={() =>
								({ update }) =>
									update({ reset: false })}
						>
							<button>Check embedding again</button>
						</form>
						{#if form?.recheck}<p role="status">{form.recheck}</p>{/if}
						{#if project.shippedAt}
							<form
								method="post"
								action={project.slackThreadTs ? '?/resyncComments' : '?/postThread'}
								use:enhance={keep}
							>
								<button>{project.slackThreadTs ? 'Resync comments' : 'Post Slack thread'}</button>
							</form>
							{#if form?.slack}<p role="status">{form.slack}</p>{:else if project.slackError}<p>
									{project.slackError}
								</p>{/if}
						{/if}
					</div>
				</details>
			{/if}
		</div>
		{#if data.similar.length}
			<h2>View similar projects</h2>
			<ul class="similar">
				{#each data.similar as similar (similar.id)}<li><ProjectCard project={similar} /></li>{/each}
			</ul>
		{/if}
	</aside>
</div>

<style>
	.project-top {
		padding-bottom: 1.5rem;
	}
	/* leaves the title row in view below the player */
	.theater {
		height: max(20rem, min(56.25vw, 100svh - 18.5rem));
		background: var(--light-blue);
	}
	.empty-theater {
		height: 3.5rem;
	}
	.theater iframe {
		display: block;
		width: 100%;
		height: 100%;
		border: 0;
		background: #fff;
	}
	.link-out {
		display: grid;
		grid-template: 100% / 100%;
		place-items: center;
		height: 100%;
	}
	.link-out > * {
		grid-area: 1 / 1;
	}
	.link-out img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	.link-out .button {
		position: relative;
		font-size: clamp(1.25rem, 2.25vw, 2rem);
	}
	.project {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 16rem;
		gap: 2rem 4rem;
		padding: 2.5rem 0 4rem;
	}
	h1 {
		margin: 0 0 0.75rem;
		font-family: var(--font-heading);
		font-size: clamp(2rem, 3.4vw, 3rem);
		font-weight: 400;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}
	.project-main :global(.project-title) {
		margin-bottom: 0.75rem;
		font-size: clamp(2rem, 3.4vw, 3rem);
	}
	.draft {
		display: grid;
		gap: 0.85rem;
		margin: 0.5rem 0 1.5rem;
		padding: 1rem 1.25rem;
		border-radius: var(--radius);
		background: var(--light-blue);
	}
	.draft-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1rem;
		min-height: 2.75rem;
	}
	.draft p,
	.draft form {
		margin: 0;
	}
	.draft-row form {
		margin-left: auto;
	}
	.to-ship {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1.25rem;
	}
	.to-ship h2 {
		margin: 0;
		font-size: 1rem;
	}
	.to-ship ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.to-ship a {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.3rem 0.65rem 0.3rem 0.4rem;
		border-radius: 999px;
		color: var(--ink);
		font-weight: 700;
		text-decoration: none;
		transition: background-color 150ms;
	}
	@media (hover: hover) {
		.to-ship a:hover {
			background: #fff;
		}
	}
	.to-ship-mark {
		display: grid;
		place-items: center;
		box-sizing: border-box;
		width: 1.375rem;
		height: 1.375rem;
		border: 2px solid var(--ink);
		border-radius: 50%;
		background: #fff;
	}
	.done .to-ship-mark {
		border-color: var(--blue);
		background: var(--blue);
		color: #fff;
	}
	.to-ship-mark :global(.to-ship-check) {
		width: 1rem;
		height: 1rem;
	}
	.team {
		margin-top: 1.5rem;
		padding: 1rem 1.25rem;
		border: 2px solid var(--ink);
		border-radius: var(--radius);
	}
	.team h2 {
		margin: 0 0 0.75rem;
		font-size: 1.25rem;
	}
	.team h2 span {
		color: rgb(0 0 0 / 55%);
		font-weight: 400;
	}
	.team-members {
		display: grid;
		gap: 0.5rem;
		margin: 0 0 1rem;
		padding: 0;
		list-style: none;
	}
	.team-members li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		font-weight: 700;
	}
	.team-members form {
		margin-left: auto;
	}
	.team-action {
		padding: 0.25rem 0.5rem;
		border: 0;
		background: none;
		color: var(--magenta);
		font: inherit;
		font-size: 0.9375rem;
		text-decoration: underline;
		cursor: pointer;
	}
	.team-note {
		display: block;
		margin: 0 0 0.5rem;
	}
	.team-invite {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 0.75rem 1rem;
	}
	/* one height for both, so their top and bottom edges line up */
	.team-invite :is(input, .button) {
		box-sizing: border-box;
		height: 2.75rem;
	}
	.team-invite input {
		flex: 1 1 14rem;
		min-width: 0;
		padding: 0 0.75rem;
		border: 2px solid var(--ink);
		border-radius: 0.5rem;
		background: #fff;
		font: inherit;
	}
	.team-invite .button {
		display: inline-flex;
		align-items: center;
	}
	.team-reset {
		margin: 0.5rem 0 0 -0.5rem;
	}
	.no-play {
		margin: 0;
		color: rgb(0 0 0 / 55%);
		font-size: 1.25rem;
		font-weight: 700;
	}
	.authors,
	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.25rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.example-by {
		margin: 0;
		font-size: 1.375rem;
	}
	.authors li {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-size: 1.375rem;
	}
	.project-details {
		display: grid;
		gap: 1rem;
		margin-top: 1rem;
	}
	.project-details :global(.project-description) {
		font-size: 1.25rem;
		line-height: 1.4;
	}
	.description {
		margin: 0;
		font-size: 1.25rem;
		line-height: 1.4;
		white-space: pre-line;
	}
	.tags a {
		display: inline-block;
		margin: -0.3rem -0.4rem;
		padding: 0.3rem 0.4rem;
		color: var(--blue);
		font-weight: 700;
	}
	.stats {
		display: flex;
		flex-wrap: wrap;
		gap: 2rem;
		margin-top: 1.5rem;
	}
	.stats form {
		margin: 0;
	}
	.stat {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin: -0.5rem -0.75rem;
		padding: 0.5rem 0.75rem;
		border: 0;
		border-radius: var(--radius);
		background: none;
		font: inherit;
		font-size: 1.375rem;
		font-weight: 700;
	}
	button.stat {
		cursor: pointer;
		transition: background-color 150ms;
	}
	@media (hover: hover) {
		button.stat:hover {
			background: var(--light-blue);
		}
	}
	.stat :global(.stat-icon) {
		height: auto;
		overflow: visible;
		transition: scale var(--spring-duration) var(--spring);
	}
	.stat :global(.stat-icon) {
		width: 2rem;
	}
	.stat[aria-pressed='true'] :global(.stat-icon) {
		fill: currentColor;
	}
	button.stat:hover :global(.stat-icon) {
		scale: 1.12;
	}
	.stat-art {
		position: relative;
		display: inline-grid;
	}
	.stat-art.popped :global(.stat-icon) {
		animation: stat-pop var(--spring-duration) var(--spring);
	}
	@keyframes stat-pop {
		from {
			scale: 0.5;
		}
	}
	.particle {
		position: absolute;
		z-index: 1;
		top: calc(50% - var(--size) / 2);
		left: calc(1.75rem - var(--size) / 2);
		width: var(--size);
		height: var(--size);
		pointer-events: none;
		animation: particle-fly var(--time) cubic-bezier(0.15, 0.8, 0.3, 1) var(--delay) both;
	}
	@keyframes particle-fly {
		0% {
			translate: 0 0;
			scale: 0;
		}
		15% {
			scale: 1.15;
		}
		65% {
			opacity: 1;
			translate: var(--dx) var(--dy);
			rotate: var(--spin);
			scale: 1;
		}
		100% {
			opacity: 0;
			translate: var(--dx) calc(var(--dy) - 20px);
			rotate: var(--spin);
			scale: 0.8;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.stat-art.popped :global(.stat-icon) {
			animation: none;
		}
	}
	.stat[aria-pressed='true'] {
		color: var(--magenta);
	}
	.stat--favorite[aria-pressed='true'] {
		color: var(--blue);
	}
	.links {
		display: grid;
		gap: 1.25rem;
	}
	.links .button {
		width: 100%;
		text-align: center;
	}
	.links :global(.inline-edit-view) {
		flex: 1;
	}
	.links :global(.link-edit) {
		align-items: center;
	}
	.links :global(.inline-edit-pencil) {
		margin-block: 0;
	}
	/* lines up with the buttons that have a pencil beside them */
	.links.editable > .button {
		width: calc(100% - 3rem);
	}
	.links form {
		margin: 0;
	}
	.admin {
		position: relative;
		justify-self: end;
	}
	.admin summary {
		padding: 0.35rem 0.8rem;
		border-radius: 999px;
		background: var(--ink);
		color: #fff;
		font-size: 0.875rem;
		font-weight: 700;
		list-style: none;
		cursor: pointer;
	}
	.admin summary::-webkit-details-marker {
		display: none;
	}
	.admin-menu {
		position: absolute;
		z-index: 5;
		top: calc(100% + 0.4rem);
		right: 0;
		display: grid;
		gap: 0.4rem;
		width: max-content;
		max-width: 16rem;
		padding: 0.5rem;
		border: 2px solid var(--ink);
		border-radius: var(--radius);
		background: #fff;
		box-shadow: 6px 6px 0 var(--navy);
	}
	.admin-menu form {
		margin: 0;
	}
	.admin-menu button {
		width: 100%;
		padding: 0.5rem 0.75rem;
		border: 0;
		border-radius: 0.5rem;
		background: none;
		font: inherit;
		font-weight: 700;
		text-align: left;
		cursor: pointer;
	}
	.admin-menu button:hover {
		background: var(--light-blue);
	}
	.admin-menu p {
		margin: 0;
		padding: 0 0.75rem 0.25rem;
		color: rgb(0 0 0 / 60%);
		font-size: 0.875rem;
	}
	.project-side h2 {
		margin: 2.5rem 0 1rem;
		font-size: 1.375rem;
	}
	.similar {
		display: grid;
		gap: 1.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	@media (width < 50rem) {
		.project {
			grid-template-columns: 1fr;
		}
		.similar {
			grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
		}
	}
</style>
