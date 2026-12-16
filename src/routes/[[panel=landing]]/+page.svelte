<script lang="ts">
	import ArrowIcon from '#lib/components/ArrowIcon.svelte';
	import '#lib/styles/landing.css';
	import { onMount, untrack } from 'svelte';
	import { prefersReducedMotion, Spring } from 'svelte/motion';
	import type { Attachment } from 'svelte/attachments';
	import { fade } from 'svelte/transition';
	import { pushState } from '$app/navigation';
	import { page } from '$app/state';
	import cursorSvg from '#lib/assets/images/landing/cursor.svg?raw';
	import trailLeftSvg from '#lib/assets/images/landing/trail-left.svg?raw';
	import trailRightSvg from '#lib/assets/images/landing/trail-right.svg?raw';
	import Head from '#lib/components/Head.svelte';
	import LandingHeader from '#lib/components/LandingHeader.svelte';
	import Sticker from '#lib/components/Sticker.svelte';
	import { insideShape } from '#lib/stickers/controller.ts';
	import { STICKER_IMAGES } from '#lib/stickers/images.ts';
	import StickerLayer from '#lib/components/StickerLayer.svelte';
	import SomeExamples from '#lib/below/SomeExamples.svelte';
	import StartExploring from '#lib/below/StartExploring.svelte';
	import HackathonTrip from '#lib/below/HackathonTrip.svelte';
	import Faq from '#lib/below/Faq.svelte';
	import LandingFooter from '#lib/below/LandingFooter.svelte';
	import WhatWillYouExplore from '#lib/below/WhatWillYouExplore.svelte';
	import WhosHackClub from '#lib/below/WhosHackClub.svelte';
	import WhatIsAnExplorable from '#lib/below/WhatIsAnExplorable.svelte';
	import { inlineSvg } from '#lib/inline-svg.ts';
	import { ARC_PATH, STAR_CENTER, STAR_CORNERS, STAR_PATH, STAR_SLICES } from '#lib/landing-badge.ts';
	import { keepPlaceOnResize } from '#lib/keep-place.ts';
	import { floatingWord } from '#lib/floating-word.ts';
	import { settleWhenHidden } from '#lib/motion.ts';
	import { Program } from '#lib/program.ts';
	import { buttonSound, SITE_KEYBOARD, SOUNDS, typingSound } from '#lib/sounds.ts';
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const stickers = $derived(form?.stickers);
	const rsvp = $derived({
		done: Boolean(form?.rsvp && 'done' in form.rsvp),
		error: (form?.rsvp && 'error' in form.rsvp && form.rsvp.error) || null
	});
	const LETTERS = [...'explorable'];
	const query = $derived(new URLSearchParams(data.attribution).toString());
	const stickersHref = $derived(query ? `/stickers?${query}` : '/stickers');
	const home = $derived(page.params.panel === 'about' ? '/about' : '/');
	const homeHref = $derived(query ? `${home}?${query}` : home);

	const open = $derived(page.state.stickersOpen ?? (page.params.panel === 'stickers' || Boolean(form?.stickers)));
	let stickersButton: HTMLAnchorElement | undefined = $state();
	let star: SVGPathElement | undefined = $state();
	let below: HTMLElement | undefined = $state();

	// log scale, so the star's edge crosses the window at an even pace
	const GROWN = Math.log(3.787);
	const WIND_UP = Math.log(0.96);
	// svelte-ignore state_referenced_locally
	const starGrowth = new Spring(open ? GROWN : 0, { stiffness: 0.09, damping: 0.42 });
	// svelte-ignore state_referenced_locally
	const arcTurn = new Spring(open ? -150 : 0, { stiffness: 0.045, damping: 0.25 });
	// svelte-ignore state_referenced_locally
	let grown = $state(open);
	$effect(() => {
		if (!open) grown = false;
		else if (starGrowth.current > GROWN - 0.05) grown = true;
	});

	onMount(() => {
		const stopKeeping = keepPlaceOnResize();
		const stopSettling = settleWhenHidden(starGrowth, arcTurn);
		return () => (stopKeeping(), stopSettling());
	});
	$effect(() => {
		const instant = untrack(() => prefersReducedMotion.current);
		arcTurn.set(open ? -150 : 0, { instant });
		if (!open || instant || starGrowth.target === GROWN) {
			starGrowth.set(open ? GROWN : 0, { instant });
			return;
		}
		starGrowth.target = WIND_UP;
		const grow = setTimeout(() => (starGrowth.target = GROWN), 90);
		return () => clearTimeout(grow);
	});

	function openStickers(event: MouseEvent) {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		pushState(stickersHref, { stickersOpen: true });
	}
	function closeStickers(event?: MouseEvent) {
		if (event && (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
		event?.preventDefault();
		if (page.state.stickersOpen) history.back();
		else pushState(homeHref, { stickersOpen: false });
	}

	const focusFirstField: Attachment<HTMLInputElement> = (input) => {
		// focus would open the on-screen keyboard
		if (!matchMedia('(pointer: coarse)').matches) input.focus({ preventScroll: true });
		return () => stickersButton?.focus({ preventScroll: true });
	};
	function closeOnClickOutside(event: MouseEvent) {
		if (!open || event.defaultPrevented) return; // the opening click is default-prevented
		const target = event.target as Element;
		if (target.closest('.landing-stickers-panel, .landing-stickers-button, .landing-header')) return;
		if (star && insideShape(star, event.clientX, event.clientY)) return;
		closeStickers();
	}

	const starIsOut = $derived(open || Math.abs(starGrowth.current) > 0.003);
	const starScale = $derived(Math.exp(starGrowth.current));
	const clipToStar: Attachment<HTMLElement> = (copy) => {
		if (!starIsOut) {
			copy.style.clipPath = '';
			return;
		}
		// every frame, since the star spins in css
		let last = '';
		let frame = requestAnimationFrame(function cut() {
			const matrix = star?.getScreenCTM();
			if (matrix) {
				const box = copy.getBoundingClientRect();
				const corners = STAR_CORNERS.map((corner) => new DOMPoint(corner.x, corner.y).matrixTransform(matrix));
				const clip = `polygon(${corners.map((p) => `${p.x - box.left}px ${p.y - box.top}px`).join(',')})`;
				if (clip !== last) copy.style.clipPath = last = clip;
			}
			frame = requestAnimationFrame(cut);
		});
		return () => cancelAnimationFrame(frame);
	};
</script>

<svelte:window onkeydown={(e) => open && e.key === 'Escape' && closeStickers()} onclick={closeOnClickOutside} />

<Head />
<!-- ios safari applies :active only when the page has a touchstart listener -->
<svelte:document ontouchstart={() => {}} />

<div class={['landing', { 'star-out': starIsOut }]}>
	<LandingHeader />
	<div class="landing-header-white" aria-hidden="true" inert {@attach clipToStar}>
		<LandingHeader inverted />
	</div>

	<main class="landing-hero" inert={open}>
		<h1 class="landing-headline">
			<span class="landing-line landing-line--first">
				<span>Make an</span>
				<!-- no whitespace between the letter spans -->
				<!-- prettier-ignore -->
				<span class="landing-word"><span class="landing-explorable floating-word" {@attach floatingWord()}>{#each LETTERS as letter, i (i)}<span>{letter}</span>{/each}{@html inlineSvg(cursorSvg, 'landing-cursor')}</span><span>,</span></span>
			</span>
			<span class="landing-line">get free prizes!</span>
		</h1>
		<p class="landing-copy">
			Build an interactive website that explains <em>anything</em>, and earn free prizes like stickers, thermal
			printers, and an <a href="#hackathon">all-expenses-paid hackathon trip</a>.
		</p>

		<!-- the launch switch (PLATFORM=open, or an admin) swaps the RSVP for a way in -->
		{#if page.data.platform}
			<form
				method={page.data.user ? 'get' : 'post'}
				action={page.data.me ? '/explore' : page.data.user ? '/welcome' : '/auth/hackclub'}
				class="landing-form landing-form--start"
			>
				{@html inlineSvg(trailLeftSvg, 'landing-trail landing-trail--left')}
				{#if !page.data.user}<input type="hidden" name="next" value="/welcome" />{/if}
				<button type="submit" {@attach buttonSound(SOUNDS.ps5Dull)}>I'm a teen!</button>
				<a class="landing-form-adult" href={Program.EDUCATOR_GUIDE} {@attach buttonSound(SOUNDS.ps5Dull)}>
					I'm a teacher
				</a>
				{@html inlineSvg(trailRightSvg, 'landing-trail landing-trail--right')}
			</form>
		{:else}
			<form method="post" action="?/rsvp" class="landing-form" use:enhance>
				{@html inlineSvg(trailLeftSvg, 'landing-trail landing-trail--left')}
				{#if rsvp.done}
					<p class="landing-form-done" role="status">You're in!</p>
				{:else}
					<label for="landing-email" class="visually-hidden">Email</label>
					<span class="landing-input">
						<input
							{@attach typingSound(SITE_KEYBOARD)}
							id="landing-email"
							type="email"
							name="email"
							placeholder="you@email.com"
							autocomplete="email"
							required
							maxlength={data.emailMaxLength}
							value={data.email ?? ''}
							aria-invalid={rsvp.error ? 'true' : undefined}
							aria-describedby="landing-fine"
						/>
					</span>
					{#each Object.entries(data.attribution) as [key, value] (key)}<input
							type="hidden"
							name={key}
							{value}
						/>{/each}
					<button type="submit" {@attach buttonSound(SOUNDS.ps5Dull)}>RSVP!</button>
				{/if}
				{@html inlineSvg(trailRightSvg, 'landing-trail landing-trail--right')}
			</form>
		{/if}
		<div class="landing-fine" id="landing-fine" aria-live="polite">
			{#if rsvp.error}
				<p>{rsvp.error}</p>
			{:else}
				{#if !page.data.platform}
					<p>RSVP to get notified when we launch on <strong>{Program.LAUNCH_DATE}.</strong></p>
				{/if}
				<p>For all teens aged 13-18, worldwide.</p>
			{/if}
		</div>
		{#if page.data.platform}
			<p class="landing-teacher"><a href="/explore">Just looking? Browse explorables <ArrowIcon /></a></p>
		{:else}
			<p class="landing-teacher">
				<a href={Program.EDUCATOR_GUIDE}>Teacher? See our edu resources <ArrowIcon /></a>
			</p>
		{/if}
	</main>

	<StickerLayer scope="landing" name="page" under={() => (starIsOut ? star : undefined)} />

	<section
		class={['landing-stickers', { 'is-open': open }]}
		aria-labelledby={open ? 'landing-stickers-panel-heading' : 'landing-stickers-heading'}
	>
		{#each STAR_SLICES as slice, i (i)}
			<svg
				class="landing-stickers-slice"
				viewBox="{STAR_CENTER.x - 100} {STAR_CENTER.y - 100} 200 200"
				aria-hidden="true"
				focusable="false"
				style:scale={starScale}
			>
				<path d={slice} />
			</svg>
		{/each}
		<svg
			class="landing-stickers-star landing-stickers-star--unseen"
			viewBox="-280 680 900 559"
			aria-hidden="true"
			focusable="false"
			style:scale={starScale}
		>
			<path d={STAR_PATH} bind:this={star} />
		</svg>
		<svg class="landing-stickers-badge" viewBox="-280 680 900 559" aria-hidden="true" focusable="false">
			<path id="landing-stickers-arc" d={ARC_PATH} fill="none" />
			<g class="landing-stickers-arc" style:rotate="{arcTurn.current}deg">
				{#each ['outline', 'text'] as layer (layer)}
					<text class="landing-stickers-arc-{layer}">
						<textPath href="#landing-stickers-arc" startOffset="55.92%" text-anchor="middle">
							Finished Hour of AI?
						</textPath>
					</text>
				{/each}
			</g>
		</svg>
		<h2 id="landing-stickers-heading" class="landing-stickers-heading">Finished Hour of AI?</h2>
		<Sticker
			id="badge-kite"
			scope="landing"
			src={STICKER_IMAGES.kite}
			sizes="(max-width: 1119px) 68px, (min-width: 1920px) 120px, 6.22vw"
			class="landing-sticker landing-sticker--kite"
		/>
		<p class="landing-stickers-copy">Get <strong>free stickers</strong> by submitting your Hour of AI project!</p>
		<a
			href={open ? homeHref : stickersHref}
			class="landing-stickers-button"
			bind:this={stickersButton}
			onclick={open ? closeStickers : openStickers}
		>
			<span>{open ? 'Close' : 'Get stickers!'}</span>
		</a>
		<Sticker
			id="badge-pinwheel"
			scope="landing"
			src={STICKER_IMAGES.pinwheel}
			sizes="(max-width: 1119px) 48px, (min-width: 1920px) 123px, 6.4vw"
			class="landing-sticker landing-sticker--pinwheel"
		/>
		<Sticker
			id="badge-flower"
			scope="landing"
			src={STICKER_IMAGES.flower}
			sizes="(max-width: 1119px) 57px, (min-width: 1920px) 118px, 6.15vw"
			class="landing-sticker landing-sticker--flower"
		/>
		<StickerLayer scope="landing" name="badge" zone={() => star} />

		{#if open}
			<div class="landing-stickers-backdrop" out:fade={{ duration: 160 }}></div>
			<div class={['landing-stickers-panel', { 'is-grown': grown }]} out:fade={{ duration: 160 }}>
				<button type="button" class="landing-stickers-sheet-close" onclick={() => closeStickers()}>Close</button>
				<p class="landing-stickers-panel-kicker">For teens (13-18):</p>
				<h2 id="landing-stickers-panel-heading" class="landing-stickers-panel-headline">
					Get free stickers by submitting your Hour of AI project!
				</h2>
				<p class="landing-stickers-panel-copy">
					Welcome to Hack Club!<br /><br />
					Submit the link to your Hour of AI project, and we'll send you stickers and swag,
					<strong>completely for free</strong> :)
				</p>
				<form method="post" action="?/stickers" class="landing-stickers-panel-form" use:enhance>
					{#each Object.entries(data.attribution) as [key, value] (key)}
						<input type="hidden" name={key} {value} />
					{/each}
					<label for="signup_email" class="visually-hidden">Email</label>
					<span class="landing-input">
						<input
							{@attach typingSound(SITE_KEYBOARD)}
							id="signup_email"
							name="email"
							type="email"
							placeholder="you@email.com"
							autocomplete="email"
							required
							maxlength={data.emailMaxLength}
							value={data.email ?? stickers?.input.email ?? ''}
							readonly={Boolean(data.email)}
							aria-invalid={stickers?.errors.email ? 'true' : undefined}
							aria-describedby={stickers?.errors.email ? 'signup_email_error' : undefined}
							{@attach focusFirstField}
						/>
					</span>
					<label for="signup_project_link" class="visually-hidden">Hour of AI project link</label>
					<span class="landing-input">
						<input
							{@attach typingSound(SITE_KEYBOARD)}
							id="signup_project_link"
							name="project_link"
							type="text"
							inputmode="url"
							placeholder="https://studio.code.org/projects/..."
							autocomplete="off"
							required
							maxlength={data.projectLinkMaxLength}
							value={stickers?.input.project_link ?? ''}
							aria-invalid={stickers?.errors.project_link ? 'true' : undefined}
							aria-describedby={stickers?.errors.project_link && !stickers.errors.email
								? 'signup_project_link_error'
								: undefined}
						/>
					</span>
					<p class="landing-stickers-problem" role="alert">
						{#if stickers?.duplicate}
							<span>Already signed up. <a href="/settings#signup">Log in</a> to see or edit it.</span>
						{:else if stickers?.errors.email}
							<span id="signup_email_error">{stickers.errors.email}</span>
						{:else if stickers?.errors.project_link}
							<span id="signup_project_link_error">{stickers.errors.project_link}</span>
						{/if}
					</p>
					<button type="submit" {@attach buttonSound(SOUNDS.ps5Dull)}>Get stickers!</button>
				</form>
				<Sticker
					id="panel-pinwheel"
					scope="landing"
					src={STICKER_IMAGES.pinwheel}
					sizes="(max-width: 1119px) 1px, (min-width: 1920px) 268px, 13.95vw"
					class="landing-panel-sticker--pinwheel"
				/>
				<Sticker
					id="panel-kite"
					scope="landing"
					src={STICKER_IMAGES.kite}
					sizes="(max-width: 1119px) 1px, (min-width: 1920px) 263px, 13.7vw"
					class="landing-panel-sticker--kite"
				/>
				<Sticker
					id="panel-flower"
					scope="landing"
					src={STICKER_IMAGES.flower}
					sizes="(max-width: 1119px) 1px, (min-width: 1920px) 320px, 16.67vw"
					class="landing-panel-sticker--flower"
				/>
				<StickerLayer scope="landing" name="panel" zone={() => star} />
			</div>
		{/if}
	</section>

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

<div class="below" bind:this={below}>
	<WhatIsAnExplorable />
	<SomeExamples pages={data.examplePages} />
	<StartExploring />
	<HackathonTrip emailMaxLength={data.emailMaxLength} attribution={data.attribution} email={data.email} {rsvp} />
	<WhosHackClub />
	<Faq />
	<WhatWillYouExplore emailMaxLength={data.emailMaxLength} attribution={data.attribution} email={data.email} {rsvp} />
	<LandingFooter />
	<StickerLayer scope="landing" name="below" zone={() => below} />
</div>
