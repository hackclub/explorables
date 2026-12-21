<script lang="ts">
	import ArrowIcon from '#lib/components/ArrowIcon.svelte';
	import { tick } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { applyAction, enhance } from '$app/forms';
	import Head from '#lib/components/Head.svelte';
	import AdminMenu from '#lib/platform/AdminMenu.svelte';
	import Avatar from '#lib/platform/Avatar.svelte';
	import Comments from '#lib/platform/Comments.svelte';
	import InlineEdit, { openEditor } from '#lib/platform/InlineEdit.svelte';
	import PlatformHeader from '#lib/platform/PlatformHeader.svelte';
	import ProjectCard from '#lib/platform/ProjectCard.svelte';
	import ShipDialog from '#lib/platform/ShipDialog.svelte';
	import TagPicker from '#lib/platform/TagPicker.svelte';
	import { previewThumbnail } from '#lib/platform/thumbnail.ts';
	import { CONTRIBUTION_MAX, PROJECT_MAX } from '#lib/project-form.ts';
	import { MINUTES_MAX, REASON_MAX, TOKENS_MAX } from '#lib/shipping.ts';
	import { SUBMISSION_FIELDS } from '#lib/submission-fields.ts';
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
	const inReview = $derived(Boolean(project.ship && !project.ship.decision));
	const LINKS = ['play_url', 'source_url'] as const;
	// the guidelines page shows the same fields, so only the checklist points back to it
	const LINK_LINES = {
		play_url: SUBMISSION_FIELDS.play_url.lines,
		source_url: [
			SUBMISSION_FIELDS.source_url.lines[0],
			'See the <a href="/submission-guidelines#code">submission guidelines</a>.'
		]
	};
	const TEXTS = (['description', 'inspiration'] as const).map((key) => ({ key, ...SUBMISSION_FIELDS[key] }));
	const missingText = $derived(TEXTS.filter((text) => !project[text.key]));
	const steps = $derived([
		{ key: 'build', label: 'Build it', lines: [], done: Boolean(project.playUrl && project.sourceUrl) },
		{ key: 'thumbnail', ...SUBMISSION_FIELDS.thumbnail, done: Boolean(project.thumbnailUrl) },
		{ key: 'describe', label: 'Describe it', lines: [], done: !missingText.length },
		...(data.contribution
			? [
					{
						key: 'contribution',
						label: 'What you did',
						lines: ["What did you do on this project? (Your teammates won't see this.)"],
						done: !data.contribution.waitingOn.length
					}
				]
			: []),
		{ key: 'ship', label: 'Ship it', lines: [], done: false }
	]);
	const current = $derived(steps.findIndex((step) => !step.done));
	const readyToShip = $derived(steps.every((step) => step.done || step.key === 'ship'));
	let opened = $state<string | null>(null);
	const stepOf = (field: string | undefined) => (LINKS.some((key) => key === field) ? 'build' : field);
	const openKey = $derived(
		opened ?? (steps.some((step) => step.key === stepOf(failure?.field)) ? stepOf(failure?.field) : steps[current]?.key)
	);
	let saving = $state<string | null>(null);
	let stepProblem = $state<{ field: string; problem: string } | null>(null);
	let draftBox: HTMLElement | undefined = $state();
	async function openStep(key: string, field = key) {
		opened = key;
		stepProblem = null;
		await tick();
		document.getElementById(`step-${field}`)?.focus();
	}
	const saveStep: SubmitFunction = ({ formData, formElement, cancel }) => {
		const field = String(formData.get('field'));
		const value = formData.get(field);
		if (saving) return cancel();
		// a blank link clears a saved one (the thumbnail has its own remove button)
		const blank = !value || (value instanceof File && !value.size);
		const saved = {
			play_url: project.playUrl,
			source_url: project.sourceUrl,
			inspiration: project.inspiration,
			contribution: data.contribution?.mine
		}[field];
		if (blank && !formData.has('remove') && !saved) {
			const problem = { thumbnail: 'Choose a screenshot.', play_url: 'Paste a link.', source_url: 'Paste a link.' }[
				field
			];
			stepProblem = { field, problem: problem ?? 'Write something first.' };
			return cancel();
		}
		saving = field;
		stepProblem = null;
		const before = draftBox?.getBoundingClientRect().top;
		return async ({ result, update }) => {
			try {
				if (result.type === 'failure' && typeof result.data?.problem === 'string') {
					stepProblem = { field, problem: result.data.problem };
					return;
				}
				await update({ reset: false });
				if (field === 'thumbnail') formElement.reset();
				opened = null;
				preview = null;
				await tick();
				// the player appears above once there's a play link, so this keeps the checklist in place
				const after = draftBox?.getBoundingClientRect().top;
				if (before !== undefined && after !== undefined) scrollBy(0, after - before);
			} finally {
				saving = null;
			}
		};
	};
	const sideThumb = $derived(project.thumbnailUrl && (project.embed || !project.playUrl));
	let preview = $state<string | null>(null);
	const showPreview = previewThumbnail((url) => (preview = url));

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
		// the clipboard can refuse (an insecure page or denied permission)
		if (
			!(await navigator.clipboard.writeText(data.team.invite).then(
				() => true,
				() => false
			))
		)
			return;
		copied = true;
		setTimeout(() => (copied = false), 2000);
	}
	const keep: SubmitFunction =
		() =>
		({ update }) =>
			update({ reset: false });
	const host = $derived.by(() => {
		// URL.parse needs safari 18
		try {
			return new URL(project.playUrl).hostname.replace(/^www\./, '');
		} catch {
			return undefined;
		}
	});

	let frame: HTMLIFrameElement | undefined = $state();
	// assumed until hydration says otherwise, so the button doesn't pop in on most browsers
	let canFullscreen = $state(true);

	$effect(() => {
		canFullscreen = document.fullscreenEnabled;
	});

	// keyed on the id alone, so a like (which reloads the data) isn't a second visit
	const tracked = $derived(project.approvedAt && !data.mine ? project.publicId : null);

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

{#snippet stepForm(field: 'play_url' | 'source_url' | 'thumbnail' | 'contribution', hiddenLabel?: string)}
	{@const problem =
		stepProblem?.field === field ? stepProblem.problem : failure?.field === field ? failure.problem : null}
	{#if field === 'thumbnail' && (preview || project.thumbnailUrl)}<span class="step-preview platform-card-thumb">
			<img src={preview ?? project.thumbnailUrl} alt="Thumbnail preview" width="600" height="400" />
		</span>{/if}
	<form
		class="platform-step-form"
		method="post"
		enctype="multipart/form-data"
		action={field === 'contribution' ? '?/contribution' : '?/edit'}
		novalidate
		use:enhance={saveStep}
	>
		<input type="hidden" name="field" value={field} />
		{#if hiddenLabel}<label class="visually-hidden" for="step-{field}">{hiddenLabel}</label>{/if}
		{#if field === 'thumbnail'}
			<input
				id="step-{field}"
				name="thumbnail"
				type="file"
				accept="image/*"
				aria-invalid={problem ? 'true' : undefined}
				aria-describedby={problem ? `${field}_error` : undefined}
				onchange={() => (stepProblem = null)}
				{@attach showPreview}
			/>
		{:else if field === 'contribution'}
			<input
				id="step-{field}"
				name="contribution"
				type="text"
				value={data.contribution?.mine ?? ''}
				maxlength={CONTRIBUTION_MAX}
				aria-invalid={problem ? 'true' : undefined}
				aria-describedby={problem ? `${field}_error` : undefined}
				oninput={() => (stepProblem = null)}
			/>
		{:else}
			<input
				id="step-{field}"
				name={field}
				type="url"
				placeholder="https://"
				value={failure?.field === field ? failure.value : field === 'play_url' ? project.playUrl : project.sourceUrl}
				maxlength={PROJECT_MAX[field]}
				aria-invalid={problem ? 'true' : undefined}
				aria-describedby={problem ? `${field}_error` : undefined}
				oninput={() => (stepProblem = null)}
			/>
		{/if}
		{#if field === 'thumbnail' && project.thumbnailUrl && !preview}
			<button
				class="platform-button platform-button--small platform-button--quiet"
				name="remove"
				value="1"
				disabled={saving === field}
			>
				Remove
			</button>
		{/if}
		<button class="platform-button platform-button--small" disabled={saving === field}>
			{saving === field ? 'Saving...' : 'Save'}
		</button>
	</form>
	{#if problem}<p class="platform-field-error" id="{field}_error" role="alert">{problem}</p>{/if}
{/snippet}

<Head title={project.title} description={project.description.slice(0, 200) || undefined} />

<div class="platform-sky project-top"><PlatformHeader /></div>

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
			<a class="platform-button" href={project.playUrl} target="_blank" rel="noopener">
				Play on {host}
				<ArrowIcon direction="up-right" />
			</a>
		</div>
	{/if}
</div>

<div class="project platform-page-width">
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
		{#if data.mine && project.approved && !data.canEdit}
			<p class="approved-note">
				It's been approved, so it stays as it is. Ask an organizer if something needs to change.
			</p>
		{/if}
		{#if !project.approvedAt}
			<section class="draft" aria-labelledby={data.canEdit ? 'to-ship-heading' : undefined} bind:this={draftBox}>
				{#if inReview}
					<p class="draft-status" role="status">
						<strong>Shipped!</strong> It will be in review for approximately 1 week, hopefully less. You don't need to do
						anything. Once it's reviewed it'll be public and you can earn your prize, we'll tell you when.
					</p>
				{:else}
					<p class="draft-status" role="status">
						<strong>Draft.</strong> Only {project.authors.length > 1 ? 'your team' : 'you'} can see it.
					</p>
				{/if}
				{#if data.canEdit && !inReview}
					<h2 id="to-ship-heading" class="visually-hidden">To ship</h2>
					<ol class="steps">
						{#each steps as step, i (step.key)}
							{@const open = step.key === openKey}
							<li class={['step', { done: step.done, open }]} aria-current={i === current ? 'step' : undefined}>
								<span class="step-mark">
									{#if step.done}{@html inlineSvg(check, 'step-check')}<span class="visually-hidden">
											Done:
										</span>{:else}{i + 1}{/if}
								</span>
								<details
									class="step-details"
									name="to-ship"
									{open}
									ontoggle={(event) => event.currentTarget.open && (opened = step.key)}
								>
									<!-- one step is always open, so the open one can't close -->
									<summary class="step-title" aria-disabled={open} onclick={(event) => open && event.preventDefault()}>
										{step.label}
									</summary>
									<div class="step-body">
										{#each step.lines as line (line)}<p>{@html line}</p>{/each}
										{#if step.key === 'build'}
											<div class="step-row">
												<p>A website that explains it through play.</p>
												<a class="platform-button platform-button--small platform-button--quiet" href="/tutorial">
													Try the tutorial
												</a>
											</div>
											{#each LINKS as key (key)}
												<div class="step-field">
													<label class="step-field-label" for="step-{key}">{SUBMISSION_FIELDS[key].label}</label>
													{#each LINK_LINES[key] as line (line)}<p>{@html line}</p>{/each}
													{@render stepForm(key)}
												</div>
											{/each}
										{:else if step.key === 'describe'}
											{#each TEXTS as text (text.key)}
												<div class="step-field">
													<p class="step-field-label">{text.label}</p>
													<p>{text.lines[0]}</p>
													<button
														type="button"
														class={[
															'platform-button platform-button--small',
															{ 'platform-button--quiet': project[text.key] }
														]}
														onclick={() => openEditor(text.key)}
													>
														{project[text.key] ? 'Edit' : 'Add'}
														{text.label.toLowerCase()}
													</button>
												</div>
											{/each}
										{:else if step.key === 'ship'}
											{#if project.ship?.decision === 'sent_back'}
												<p class="ship-sent-back"><strong>Sent back:</strong> {project.ship.reason}</p>
											{/if}
											{#if !data.canShip}
												<p class="step-note">{data.notYet}</p>
											{:else if !readyToShip}
												<p>Finish the steps above first.</p>
											{:else}
												<ShipDialog {project} label={project.ship ? 'Ship again' : 'Ship it!'} />
											{/if}
										{:else if step.key === 'contribution' && !data.mine}
											{#if data.contribution?.waitingOn.length}
												<p class="step-note">Waiting on {data.contribution.waitingOn.join(', ')}.</p>
											{/if}
										{:else if step.key === 'thumbnail' || step.key === 'contribution'}
											{@render stepForm(step.key, step.label)}
											{#if step.key === 'contribution' && data.contribution?.mine && data.contribution.waitingOn.length}
												<p class="step-note">Waiting on {data.contribution.waitingOn.join(', ')}.</p>
											{/if}
										{/if}
									</div>
								</details>
								{#if !open}
									{#if step.key === 'ship'}
										{#if !data.canShip}<p class="step-note">{data.notYet}</p>{/if}
									{:else if step.key === 'contribution' && !step.done && (data.contribution?.mine || !data.mine)}
										<p class="step-note">Waiting on {data.contribution?.waitingOn.join(', ')}.</p>
									{:else if step.key === 'describe' && !step.done}
										<button
											type="button"
											class="platform-button platform-button--small platform-button--quiet step-open"
											onclick={() => openEditor(missingText[0].key)}
										>
											Add {missingText[0].label.toLowerCase()}
										</button>
									{:else if !step.done}
										<button
											type="button"
											class="platform-button platform-button--small platform-button--quiet step-open"
											onclick={() => openStep(step.key, step.key === 'build' ? 'play_url' : step.key)}
										>
											{step.key === 'build' ? 'Add links' : `Add ${step.label.toLowerCase()}`}
										</button>
									{/if}
								{/if}
							</li>
						{/each}
					</ol>
					<a class="to-ship-guidelines" href="/submission-guidelines">Submission guidelines <ArrowIcon /></a>
				{/if}
				{#if form?.shipProblem}<p class="platform-field-error" role="alert">{form.shipProblem}</p>{/if}
			</section>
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
							<button type="button" class="platform-button platform-button--small" onclick={copyInvite}>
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
			{#each TEXTS as text (text.key)}
				<div class={['text-field', { filled: project[text.key] }]}>
					<h2 class="text-heading">{text.label}</h2>
					<InlineEdit
						class="project-description"
						field={text.key}
						label={text.label}
						type="textarea"
						value={project[text.key]}
						editable={data.canEdit}
						inline
						hint={text.lines.join(' ')}
						maxlength={PROJECT_MAX[text.key]}
						{failure}
					>
						{#if project[text.key]}<p class="description">{project[text.key]}</p>{/if}
					</InlineEdit>
				</div>
			{/each}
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

		{#if project.approvedAt}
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
		<div class={['links', { editable: data.canEdit && project.approvedAt }]}>
			{#if project.playUrl && project.embed && canFullscreen}
				<button
					type="button"
					class="platform-button platform-button--small platform-button--quiet"
					onclick={() => frame?.requestFullscreen()}
				>
					Fullscreen
				</button>
			{/if}
			<InlineEdit
				class="link-edit"
				field="play_url"
				label="Play link"
				type="url"
				value={project.playUrl}
				editable={data.canEdit && Boolean(project.approvedAt)}
				maxlength={PROJECT_MAX.play_url}
				required={Boolean(project.approvedAt)}
				{failure}
			>
				{#if project.playUrl}<a
						class="platform-button platform-button--small platform-button--quiet"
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
				editable={data.canEdit && Boolean(project.approvedAt)}
				maxlength={PROJECT_MAX.source_url}
				required={Boolean(project.approvedAt)}
				{failure}
			>
				{#if project.sourceUrl}<a
						class="platform-button platform-button--small platform-button--quiet"
						href={project.sourceUrl}
						target="_blank"
						rel="noopener"
					>
						View source code
					</a>{/if}
			</InlineEdit>
			{#snippet thumb()}
				<span class="platform-card-thumb">
					<img src={project.thumbnailUrl} alt="Project thumbnail" width="600" height="400" />
				</span>
			{/snippet}
			<InlineEdit
				field="thumbnail"
				label="Thumbnail"
				value={project.thumbnailUrl ?? ''}
				editable={data.canEdit && Boolean(project.approvedAt)}
				trigger={!sideThumb && project.thumbnailUrl ? 'Replace thumbnail' : undefined}
				children={sideThumb ? thumb : undefined}
				{failure}
			>
				{#snippet control(id, _value, errorId)}
					{#if preview}<span class="platform-thumb-preview platform-card-thumb">
							<img src={preview} alt="Thumbnail preview" width="600" height="400" />
						</span>{/if}
					<input
						{id}
						name="thumbnail"
						type="file"
						accept="image/*"
						required
						aria-invalid={Boolean(errorId) || undefined}
						aria-describedby={errorId}
						{@attach showPreview}
					/>
				{/snippet}
			</InlineEdit>
			{#if data.isAdmin}
				<AdminMenu open={Boolean(form?.recheck || form?.slack || form?.review)}>
					{#if project.ship?.hoursSpent != null}
						<p>{project.ship.hoursSpent} hours spent</p>
						<p class="admin-ship-text">AI: {project.ship.aiDeclaration}</p>
						{#if project.ship.comments}<p class="admin-ship-text">Comments: {project.ship.comments}</p>{/if}
					{/if}
					{#if project.authors.length > 1}
						{#each project.authors as author (author.id)}
							<p class="admin-ship-text">
								{author.username}: {project.contributions.find((c) => c.userId === author.id)?.text ?? 'no answer yet'}
							</p>
						{/each}
					{/if}
					{#if project.ship?.decision === 'approved'}
						<p>Approved: {project.ship.tokens} tokens, {project.ship.minutes} minutes</p>
					{:else if project.ship?.decision === 'sent_back'}
						<p>Sent back: {project.ship.reason}</p>
					{:else if project.ship}
						<form class="review-form" method="post" action="?/review" use:enhance={keep}>
							<input type="hidden" name="decision" value="approved" />
							<label>Minutes spent <input name="minutes" type="number" min="0" max={MINUTES_MAX} required /></label>
							<label>Tokens <input name="tokens" type="number" min="0" max={TOKENS_MAX} value="1" required /></label>
							<button class="review-button">Approve</button>
						</form>
						<form class="review-form" method="post" action="?/review" use:enhance={keep}>
							<input type="hidden" name="decision" value="sent_back" />
							<label>
								Why, shown to them <textarea name="reason" maxlength={REASON_MAX} rows="3" required></textarea>
							</label>
							<button class="review-button">Send back</button>
						</form>
						{#if form?.review}<p role="alert">{form.review}</p>{/if}
					{/if}
					{#if data.verifiedViews !== null}
						<p>{data.verifiedViews} logged-in {data.verifiedViews === 1 ? 'viewer' : 'viewers'}</p>
					{/if}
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
					{#if project.approvedAt}
						<form method="post" action={project.slackThreadTs ? '?/resyncComments' : '?/postThread'} use:enhance={keep}>
							<button>{project.slackThreadTs ? 'Resync comments' : 'Post Slack thread'}</button>
						</form>
						{#if form?.slack}<p role="status">{form.slack}</p>{:else if project.slackError}<p>
								{project.slackError}
							</p>{/if}
					{/if}
				</AdminMenu>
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
	.ship-sent-back,
	.admin-ship-text {
		white-space: pre-line;
	}
	.review-form {
		display: grid;
		gap: 0.35rem;
		padding: 0.5rem 0.75rem;
	}
	.review-form + .review-form {
		border-top: 1px solid #c4dcef;
	}
	.review-form label {
		display: grid;
		gap: 0.15rem;
		margin: 0;
		font-size: 0.875rem;
		font-weight: 700;
	}
	.review-form :is(input, textarea),
	.review-form .review-button {
		width: 100%;
		padding: 0.3rem 0.5rem;
		border: 1px solid #8aa3bd;
		border-radius: 0.4rem;
		background: #fff;
		font: inherit;
		font-size: 0.875rem;
		font-weight: 400;
	}
	.review-form .review-button {
		font-weight: 700;
		text-align: center;
	}
	.approved-note {
		margin: 0.25rem 0 1rem;
		opacity: 0.8;
		font-size: 0.95rem;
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
	.link-out .platform-button {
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
		gap: 1rem;
		margin: 0.5rem 0 1.5rem;
		padding: 1.25rem;
		border-radius: var(--radius);
		background: var(--light-blue);
	}
	.draft p,
	.draft form {
		margin: 0;
	}
	.steps {
		display: grid;
		gap: 0.25rem;
		margin: 0;
		padding: 0;
		list-style: none;
		interpolate-size: allow-keywords;
	}
	.step {
		display: grid;
		grid-template-columns: 1.75rem minmax(0, 1fr) auto;
		align-items: start;
		column-gap: 0.85rem;
		padding: 0.25rem 0.75rem;
		border-radius: var(--radius);
		transition: background-color 300ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.step.open {
		background: #fff;
	}
	.step-mark {
		display: grid;
		grid-row: 1;
		margin-top: 0.5rem;
		place-items: center;
		box-sizing: border-box;
		width: 1.75rem;
		height: 1.75rem;
		border: 2px solid var(--ink);
		border-radius: 50%;
		background: #fff;
		font-weight: 700;
		font-size: 0.875rem;
	}
	.done .step-mark {
		border-color: var(--blue);
		background: var(--blue);
		color: #fff;
	}
	.open:not(.done) .step-mark {
		border-color: var(--blue);
		color: var(--blue);
	}
	.step-mark :global(.step-check) {
		width: 1.125rem;
		height: 1.125rem;
	}
	.step-details {
		grid-column: 2 / -1;
		grid-row: 1;
	}
	/* the padding leaves room for a lifted button and its shadow inside the clip */
	.step-details::details-content {
		block-size: 0;
		margin-inline: -6px;
		padding-inline: 6px;
		overflow: clip;
		transition:
			block-size 300ms cubic-bezier(0.2, 0.8, 0.2, 1),
			content-visibility 300ms allow-discrete;
	}
	.step-details[open]::details-content {
		block-size: auto;
	}
	.step-title {
		display: flex;
		align-items: center;
		min-height: 2.75rem;
		font-size: 1.125rem;
		font-weight: 700;
		line-height: 1.2;
		list-style: none;
		cursor: pointer;
	}
	.step-title::-webkit-details-marker {
		display: none;
	}
	.open .step-title {
		cursor: default;
	}
	@media (hover: hover) {
		.step:not(.open) .step-title:hover {
			color: var(--blue);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.step,
		.step-details::details-content {
			transition: none;
		}
	}
	.done:not(.open) .step-title {
		color: rgb(0 0 0 / 55%);
	}
	.step > :is(.step-open, .step-note) {
		grid-row: 1;
		grid-column: 3;
		align-self: center;
	}
	.step-body {
		display: grid;
		justify-items: start;
		gap: 0.5rem;
		padding: 0.25rem 0 1rem;
	}
	.step-body p {
		line-height: 1.35;
	}
	.step-body p :global(a) {
		color: var(--blue);
		font-weight: 700;
	}
	.step-body > :is(.platform-button, form) {
		margin-top: 0.75rem;
	}
	.step-note {
		font-weight: 700;
	}
	.platform-step-form {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
	}
	.platform-step-form :is(input[type='url'], input[type='text']) {
		flex: 1 1 16rem;
		box-sizing: border-box;
		min-width: 0;
		height: 2.75rem;
		padding: 0 0.75rem;
		border: 2px solid var(--ink);
		border-radius: 0.5rem;
		background: #fff;
		font: inherit;
	}
	.platform-step-form input[type='file'] {
		flex: 1 1 10rem;
		min-width: 0;
	}
	.platform-step-form :is(input, .platform-button)[aria-invalid='true'] {
		border-color: var(--magenta);
	}
	.step-body .platform-button {
		display: inline-flex;
		align-items: center;
		box-sizing: border-box;
		height: 2.75rem;
	}
	.step-preview {
		width: min(100%, 18rem);
		margin-top: 0.75rem;
	}
	.step-preview img {
		display: block;
		width: 100%;
		height: auto;
	}
	.to-ship-guidelines {
		justify-self: end;
		color: var(--blue);
		font-weight: 700;
	}
	@media (width < 40rem) {
		.step > :is(.step-open, .step-note) {
			grid-row: 2;
			grid-column: 2 / -1;
			justify-self: start;
			margin-top: 0.35rem;
		}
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
	.team-invite :is(input, .platform-button) {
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
	.team-invite .platform-button {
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
	/* room above the text for the edit box's border, which sits outside it */
	.text-field {
		display: grid;
		gap: calc(0.8rem + 2px);
	}
	.text-heading {
		display: none;
		margin: 0;
		font: 700 1.25rem / 1.4 var(--font-body);
	}
	.filled > .text-heading,
	.text-field:has(:global(details[open])) > .text-heading {
		display: block;
	}
	.step-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		justify-self: stretch;
		gap: 0.5rem 1rem;
	}
	.step-field {
		display: grid;
		justify-self: stretch;
		gap: 0.35rem;
	}
	.step-body > * + .step-field {
		margin-top: 0.75rem;
	}
	.step-field > :is(.platform-step-form, .platform-button) {
		justify-self: start;
		margin-top: 0.25rem;
	}
	.step-field-label {
		font-weight: 700;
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
	.links .platform-button {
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
	.links.editable > .platform-button {
		width: calc(100% - 3rem);
	}
	.links form {
		margin: 0;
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
