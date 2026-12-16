<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { fly } from 'svelte/transition';
	import Head from '#lib/components/Head.svelte';
	import Avatar from '#lib/platform/Avatar.svelte';
	import Dashes from '#lib/platform/Dashes.svelte';
	import PlatformHeader from '#lib/platform/PlatformHeader.svelte';
	import { NOT_USERNAME_CHARACTERS, USERNAME, usernameFormatProblem } from '#lib/username.ts';
	import type { PageProps, SubmitFunction } from './$types';

	let { data, form }: PageProps = $props();

	let username = $state(untrack(() => form?.username ?? data.suggestion));
	let talkAbout = $state(untrack(() => form?.talkAbout ?? ''));
	let problem = $state(untrack(() => form?.problem ?? null));
	let talkProblem = $state(untrack(() => form?.talkProblem ?? null));
	let alternative = $state('');
	const examples = untrack(() => data.examples);
	let example = $state(0);
	const still = $derived(prefersReducedMotion.current);
	let hidden = $state(false);
	$effect(() => {
		if (still || talkAbout || hidden) return;
		const timer = setInterval(() => (example = (example + 1) % examples.length), 3000);
		return () => clearInterval(timer);
	});

	$effect(() => {
		const name = username;
		alternative = '';
		if (!USERNAME.test(name)) return;
		const controller = new AbortController();
		const timer = setTimeout(async () => {
			const response = await fetch(`/welcome/username?name=${encodeURIComponent(name)}`, {
				signal: controller.signal
			}).catch(() => null);
			if (!response?.ok) return;
			const result: { problem: string | null; suggestion: string | null } = await response.json();
			problem = result.problem;
			alternative = result.suggestion ?? '';
		}, 300);
		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	});

	function typeUsername(event: Event & { currentTarget: HTMLInputElement }) {
		const input = event.currentTarget;
		const clean = input.value.replace(NOT_USERNAME_CHARACTERS, '');
		if (clean !== input.value) {
			const caret = input.value.slice(0, input.selectionStart ?? 0).replace(NOT_USERNAME_CHARACTERS, '').length;
			input.value = clean;
			input.setSelectionRange(caret, caret);
		}
		username = clean;
		problem = null;
	}

	const teamNames = $derived.by(() => {
		const names = data.team?.members.map((member) => member.username) ?? [];
		return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
	});

	const check: SubmitFunction = ({ cancel, formElement }) => {
		problem = usernameFormatProblem(username) ?? problem;
		talkProblem = !data.team && !talkAbout.trim() ? 'Tell us something!' : null;
		if (problem || talkProblem) {
			cancel();
			formElement.querySelector<HTMLElement>(problem ? '#username' : '#talk_about')?.focus();
			return;
		}
		return async ({ result, update }) => {
			if (result.type === 'failure') {
				problem = (result.data?.problem as string | null) ?? null;
				talkProblem = (result.data?.talkProblem as string | null) ?? null;
				return;
			}
			await update();
		};
	};

	// for browsers without field-sizing, so wrapped lines still grow the box
	function growToFit(textarea: HTMLTextAreaElement) {
		if (CSS.supports('field-sizing', 'content')) return;
		const fit = () => {
			textarea.style.height = 'auto';
			textarea.style.height = `${textarea.scrollHeight}px`;
		};
		textarea.addEventListener('input', fit);
		fit();
		return { destroy: () => textarea.removeEventListener('input', fit) };
	}

	// it wraps like a textarea but answers in one line, so enter sends it
	function submitOnEnter(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
		if (event.key !== 'Enter' || event.isComposing) return;
		event.preventDefault();
		event.currentTarget.form?.requestSubmit();
	}

	const third = Math.ceil(examples.length / 3);
	const rows = [examples.slice(0, third), examples.slice(third, 2 * third), examples.slice(2 * third)];
</script>

<Head title="Welcome" />
<svelte:document onvisibilitychange={() => (hidden = document.hidden)} />
<div class={['platform-sky welcome', { 'welcome--team': data.team }]}>
	<PlatformHeader />
	<form method="post" class="welcome-form" novalidate use:enhance={check}>
		<div class="welcome-name">
			<label for="username">Username</label>
			<input
				id="username"
				name="username"
				type="text"
				value={username}
				maxlength="20"
				autocomplete="username"
				spellcheck="false"
				oninput={typeUsername}
				aria-invalid={problem ? 'true' : undefined}
				aria-describedby={problem ? 'username_error' : 'username_hint'}
			/>
			{#if problem}
				<span class="welcome-error" id="username_error">
					{problem}
					{#if alternative}
						<button
							type="button"
							class="welcome-alternative"
							onclick={() => ([username, problem, alternative] = [alternative, null, ''])}
						>
							Use {alternative}
						</button>
					{/if}
				</span>
			{:else}
				<span class="welcome-hint" id="username_hint">
					3-20 letters, numbers, dashes or underscores. Not your full name.
				</span>
			{/if}
		</div>

		{#if data.team}
			<h1 class="welcome-question">{data.team.title}</h1>
			<p class="welcome-team">
				<span class="welcome-team-faces">
					{#each data.team.members as member (member.id)}
						<Avatar username={member.username} slackId={member.slackId} size="2.5rem" />
					{/each}
				</span>
				by {teamNames}
			</p>
		{:else}
			{#if data.inviteProblem}<p class="welcome-invite-problem" role="status">{data.inviteProblem}</p>{/if}
			<label class="welcome-question" for="talk_about">What could you talk about for an hour?</label>
			<div class="welcome-answer">
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
				<div class="welcome-field" onclick={(event) => event.currentTarget.querySelector('textarea')?.focus()}>
					<textarea
						use:growToFit
						id="talk_about"
						name="talk_about"
						rows="1"
						bind:value={talkAbout}
						maxlength="80"
						autocomplete="off"
						onkeydown={submitOnEnter}
						oninput={() => (talkProblem = null)}
						aria-invalid={talkProblem ? 'true' : undefined}
						aria-describedby={talkProblem ? 'talk_about_error' : undefined}></textarea>
					{#if !talkAbout}
						<span class="welcome-ticker" aria-hidden="true">
							{#key example}
								<span
									in:fly={{ y: still ? 0 : '100%', duration: 350, opacity: 0 }}
									out:fly={{ y: still ? 0 : '-100%', duration: 350, opacity: 0 }}
								>
									{examples[example]}
								</span>
							{/key}
						</span>
					{/if}
				</div>
			</div>
			{#if talkProblem}<span class="welcome-error" id="talk_about_error">{talkProblem}</span>{/if}
		{/if}

		<button class="platform-button welcome-go">{data.team ? 'Join the team!' : "Let's go!"}</button>
	</form>

	{#if !data.team}
		<div class="welcome-drift" aria-hidden="true">
			{#each rows as row, i (i)}
				<ul class={['welcome-drift-row', { 'welcome-drift-row--back': i === 1 }]}>
					{#each [...row, ...row] as topic, j (j)}<li>{topic}</li>{/each}
				</ul>
			{/each}
		</div>
	{/if}
	<Dashes />
</div>

<style>
	.welcome {
		display: flex;
		flex-direction: column;
		min-height: 100svh;
		overflow: clip;
	}
	.welcome-form {
		display: flex;
		flex-direction: column;
		align-items: center;
		width: min(36rem, 100% - 2rem);
		margin: clamp(1rem, 3vh, 3rem) auto 0;
		text-align: center;
	}
	.welcome-name {
		display: grid;
		grid-template-columns: auto auto;
		justify-content: center;
		align-items: baseline;
		gap: 0.35rem 0.75rem;
		padding: 1.25rem 1.25rem 0.9rem;
		border-radius: var(--radius);
		background: #fff;
		font-weight: 700;
	}
	.welcome-name input {
		width: 14rem;
		max-width: 100%;
		padding: 0.6rem 0.75rem;
		border: 2px solid var(--ink);
		border-radius: 0.5rem;
		font: inherit;
		font-weight: 400;
	}
	.welcome-name input:focus-visible {
		outline: 3px solid var(--sky-blue);
		outline-offset: 1px;
	}
	.welcome-name :is(.welcome-hint, .welcome-error) {
		grid-column: 1 / -1;
	}
	.welcome-hint {
		color: rgb(0 0 0 / 65%);
		font-size: 0.875rem;
		font-weight: 400;
	}
	.welcome-error {
		margin-top: 0.4rem;
		color: var(--magenta);
		font-weight: 700;
	}
	.welcome-alternative {
		margin-left: 0.4rem;
		padding: 0.15rem 0.6rem;
		border: 2px solid var(--ink);
		border-radius: 0.5rem;
		background: #fff;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
	}
	.welcome-answer + .welcome-error {
		margin-top: 0.9rem;
	}
	.welcome-question {
		margin: clamp(1.5rem, 5vh, 3.5rem) 0 1.25rem;
		color: var(--navy);
		font-family: var(--font-heading);
		font-size: clamp(2.125rem, 5.5vw, 3.75rem);
		font-weight: 400;
		line-height: 1.05;
		text-wrap: balance;
	}
	.welcome-team {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.5rem 0.75rem;
		margin: 0;
		font-size: 1.25rem;
		font-weight: 700;
	}
	.welcome-team-faces {
		display: flex;
		gap: 0.25rem;
	}
	.welcome-invite-problem {
		margin: clamp(1.5rem, 5vh, 3.5rem) 0 0;
		padding: 0.5rem 1rem;
		border-radius: var(--radius);
		background: #fff;
		color: var(--magenta);
		font-weight: 700;
	}
	.welcome-invite-problem + .welcome-question {
		margin-top: 1rem;
	}
	.welcome--team .welcome-form {
		margin-block: auto;
		padding-bottom: 2rem;
	}
	.welcome--team > :global(.platform-dashes) {
		margin-bottom: 1rem;
	}
	.welcome-answer {
		width: min(48rem, 100vw - 2rem);
		container-type: inline-size;
	}
	.welcome-field {
		position: relative;
		display: grid;
		align-items: center;
		min-height: calc(1lh + 1.8rem + 4px);
		padding: 0.9rem 1.25rem;
		border: 2px solid var(--ink);
		border-radius: var(--radius);
		background: #fff;
		box-shadow: 6px 6px 0 var(--navy);
		font-family: var(--font-heading);
		font-size: 1.5rem;
		line-height: 1.2;
		text-align: center;
		cursor: text;
	}
	.welcome-field:focus-within {
		outline: 3px solid var(--sky-blue);
		outline-offset: 3px;
	}
	.welcome-field textarea {
		display: block;
		width: 100%;
		min-height: 1lh;
		padding: 0;
		border: 0;
		outline: none;
		background: none;
		color: var(--ink);
		font: inherit;
		text-align: inherit;
		resize: none;
		overflow: hidden;
		field-sizing: content;
	}
	.welcome-ticker {
		position: absolute;
		inset: 0;
		display: grid;
		align-items: center;
		padding: 0.9rem 1.25rem;
		overflow: hidden;
		border-radius: calc(var(--radius) - 2px);
		color: rgb(0 0 0 / 35%);
		pointer-events: none;
	}
	.welcome-ticker span {
		grid-area: 1 / 1;
	}
	@container (width < 47rem) {
		.welcome-field {
			min-height: calc(2lh + 1.8rem + 4px);
			font-size: 1.25rem;
		}
	}
	@container (width < 26rem) {
		.welcome-field {
			font-size: 1.125rem;
		}
	}
	.welcome-go {
		margin-top: 1.5rem;
		padding: 0.95rem 2rem;
		font-size: clamp(1.25rem, 2.2vw, 1.625rem);
	}
	.welcome-drift {
		display: grid;
		gap: 0.6rem;
		margin: auto 0 1rem;
		padding-top: clamp(1rem, 3vh, 3rem);
	}
	.welcome-drift-row {
		display: flex;
		gap: 0.75rem;
		width: max-content;
		margin: 0;
		padding: 0;
		list-style: none;
		animation: welcome-drift 240s linear infinite;
	}
	.welcome-drift-row--back {
		animation-direction: reverse;
		animation-duration: 280s;
	}
	.welcome-drift-row:nth-child(3) {
		animation-duration: 260s;
	}
	.welcome-drift-row li {
		padding: 0.45rem 1.1rem;
		border: 2px solid var(--navy);
		border-radius: 999px;
		background: #fff;
		color: var(--navy);
		font-weight: 700;
		white-space: nowrap;
	}
	@keyframes welcome-drift {
		to {
			translate: calc(-50% - 0.375rem) 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.welcome-drift-row {
			animation: none;
		}
	}
</style>
