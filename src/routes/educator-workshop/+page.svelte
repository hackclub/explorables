<script lang="ts">
	import ArrowIcon from '#lib/components/ArrowIcon.svelte';
	import { page } from '$app/state';
	import '#lib/styles/landing.css';
	import '#lib/styles/educator-workshop.css';
	import { enhance } from '$app/forms';
	import cursorSvg from '#lib/assets/images/landing/cursor.svg?raw';
	import trailLeftSvg from '#lib/assets/images/workshop/trail-left.svg?raw';
	import trailRightSvg from '#lib/assets/images/workshop/trail-right.svg?raw';
	import Head from '#lib/components/Head.svelte';
	import LandingHeader from '#lib/components/LandingHeader.svelte';
	import { inlineSvg } from '#lib/inline-svg.ts';
	import { Program } from '#lib/program.ts';
	import { buttonSound, SITE_KEYBOARD, SOUNDS, typingSound } from '#lib/sounds.ts';
	import type { WorkshopErrors, WorkshopField } from '#lib/workshop-form.ts';
	import type { FullAutoFill } from 'svelte/elements';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const done = $derived(Boolean(form && 'done' in form));
	const errors: WorkshopErrors = $derived((form && 'errors' in form && form.errors) || {});
	const input = $derived(form && 'input' in form ? form.input : null);
	const query = $derived(new URLSearchParams(data.attribution).toString());
	const homeHref = $derived(query ? `/?${query}` : '/');

	const FIELDS: {
		name: WorkshopField;
		label: string;
		placeholder: string;
		autocomplete: FullAutoFill;
		type?: string;
	}[] = [
		{ name: 'first_name', label: 'First name', placeholder: 'Orpheus', autocomplete: 'given-name' },
		{ name: 'last_name', label: 'Last name', placeholder: 'Orpheuslastname', autocomplete: 'family-name' },
		{ name: 'email', label: 'Email', placeholder: 'you@email.com', autocomplete: 'email', type: 'email' },
		{
			name: 'school',
			label: 'Your school',
			placeholder: 'Orpheus High School, Burlington...',
			autocomplete: 'organization'
		},
		{
			name: 'role',
			label: 'Your role in school',
			placeholder: 'CS teacher, Math lecturer, librarian...',
			autocomplete: 'organization-title'
		}
	];
</script>

<Head
	title="Educator workshop"
	description="Run a workshop where your students make their first explorable, in one or two class periods. Sign up to get the facilitator guide, slides, starter file and worksheet."
	indexed
/>
<!-- ios safari applies :active only when the page has a touchstart listener -->
<svelte:document ontouchstart={() => {}} />

{#snippet trails()}
	{@html inlineSvg(trailLeftSvg, 'landing-trail workshop-trail workshop-trail--left')}
	{@html inlineSvg(trailRightSvg, 'landing-trail workshop-trail workshop-trail--right')}
{/snippet}

<div class="landing workshop">
	<LandingHeader />

	<main class="workshop-main">
		<h1 class="workshop-headline">
			<span class="workshop-line">
				Run an educator <span class="workshop-last-word">
					workshop{@html inlineSvg(cursorSvg, 'landing-cursor workshop-cursor')}
				</span>
			</span>
			<span class="workshop-line">on making explorables.</span>
		</h1>
		<p class="workshop-teens">
			<a href={homeHref}>Check out the main Explorables Challenge for teens <ArrowIcon /></a>
		</p>
		<div class="workshop-copy">
			<p>
				Sign up to receive materials for a workshop that you can run in one or two class periods. No coding background
				needed!
			</p>
			<p>
				Every student leaves with a first version of their own explorable that includes one page, one interaction, and a
				few short paragraphs. Students who want to keep it going can work on it over winter break and submit it to the
				challenge.
			</p>
			<p>
				The materials include a step-by-step facilitator guide, a short slide deck, a starter file that students can
				edit, and a planning worksheet.
			</p>
			{#if page.data.platform}
				<p>We'll email you the materials.</p>
			{:else}
				<p>We'll send you the materials when the challenge opens on <strong>{Program.LAUNCH_DATE}</strong>.</p>
			{/if}
		</div>

		{#if done}
			<div class="workshop-submit">
				{@render trails()}
				<p class="workshop-done" role="status" tabindex="-1">You're signed up!</p>
			</div>
		{:else}
			<form
				method="post"
				class="workshop-form"
				use:enhance={() =>
					async ({ update }) => {
						await update();
						document.querySelector<HTMLElement>('.workshop-form [aria-invalid="true"], .workshop-done')?.focus();
					}}
			>
				{#each FIELDS as field (field.name)}
					<div class={['workshop-field', `workshop-field--${field.name}`]}>
						<label for="workshop-{field.name}">{field.label}</label>
						<span class="workshop-input">
							<input
								{@attach typingSound(SITE_KEYBOARD)}
								id="workshop-{field.name}"
								name={field.name}
								type={field.type ?? 'text'}
								placeholder={field.placeholder}
								autocomplete={field.autocomplete}
								required
								maxlength={data.maxLength[field.name]}
								value={input?.[field.name] ?? ''}
								aria-invalid={errors[field.name] ? 'true' : undefined}
								aria-describedby={errors[field.name] ? `workshop-${field.name}-error` : undefined}
							/>
						</span>
						{#if errors[field.name]}<p class="workshop-error" id="workshop-{field.name}-error">
								{errors[field.name]}
							</p>{/if}
					</div>
				{/each}
				{#each Object.entries(data.attribution) as [key, value] (key)}<input type="hidden" name={key} {value} />{/each}
				<div class="workshop-submit">
					{@render trails()}
					<button type="submit" {@attach buttonSound(SOUNDS.ps5Dull)}>Sign up to receive workshop materials!</button>
				</div>
			</form>
		{/if}

		<p class="workshop-links">
			<a href={Program.EDUCATOR_GUIDE}>Learn more in our educator guide <ArrowIcon /></a>
			<a href={homeHref}>Teen? Check out Explorables Challenge <ArrowIcon /></a>
		</p>
	</main>

	<enhanced:img
		src="#lib/assets/images/landing/foliage-left.png?w=96;160;240;360;480;720;960&format=avif;webp"
		sizes="(max-width: 1119px) 26vw, (min-width: 1920px) 391px, 20.37vw"
		alt=""
		class="landing-foliage landing-foliage--left"
	/>
	<enhanced:img
		src="#lib/assets/images/landing/foliage-right.png?w=96;160;240;360;480;720;960&format=avif;webp"
		sizes="(max-width: 1119px) 44vw, (min-width: 1920px) 708px, 36.88vw"
		alt=""
		class="landing-foliage landing-foliage--right"
	/>
</div>
