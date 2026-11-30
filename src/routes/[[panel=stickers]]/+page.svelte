<script lang="ts">
	// The landing page, at / and at /stickers (the same page with the stickers star open): the RSVP above the fold, the
	// sections below it. The headline is real text, with "explorable" built letter by letter.
	import '#lib/styles/landing.css';
	import { onMount } from 'svelte';
	import { Spring } from 'svelte/motion';
	import type { Attachment } from 'svelte/attachments';
	import { fade } from 'svelte/transition';
	import { pushState } from '$app/navigation';
	import { page } from '$app/state';
	import cursorSvg from '#lib/assets/images/landing/cursor.svg?raw';
	import foliageLeft from '#lib/assets/images/landing/foliage-left.webp';
	import foliageRight from '#lib/assets/images/landing/foliage-right.webp';
	import flagGuy from '#lib/assets/images/stickers/flag-guy.webp';
	import hackClubJapanese from '#lib/assets/images/stickers/hack-club-japanese.webp';
	import logOn from '#lib/assets/images/stickers/log-on.webp';
	import trailLeftSvg from '#lib/assets/images/landing/trail-left.svg?raw';
	import trailRightSvg from '#lib/assets/images/landing/trail-right.svg?raw';
	import Head from '#lib/components/Head.svelte';
	import LandingHeader from '#lib/components/LandingHeader.svelte';
	import Sticker from '#lib/components/Sticker.svelte';
	import { insideShape } from '#lib/stickers/controller.ts';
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
	import { ARC_PATH, STAR_CENTER, STAR_PATH, STAR_SLICES } from '#lib/landing-badge.ts';
	import { keepPlaceOnResize } from '#lib/keep-place.ts';
	import { floatingWord } from '#lib/floating-word.ts';
	import { settleWhenHidden } from '#lib/motion.ts';
	import { Program } from '#lib/program.ts';
	import { buttonSound, SITE_KEYBOARD, SOUNDS, typingSound } from '#lib/sounds.ts';
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	// The email boxes' result (the RSVP and the hackathon trip's share it: they sign up the same way, so either one
	// done shows on both).
	// The stickers form's problems, if it came back with any (what was typed, and what's wrong).
	const stickers = $derived(form?.stickers);
	const rsvp = $derived({
		done: Boolean(form?.rsvp && 'done' in form.rsvp),
		error: (form?.rsvp && 'error' in form.rsvp && form.rsvp.error) || null
	});
	const LETTERS = [...'explorable'];
	// The stickers link carries ref/utm too (the attribution cookie is the fallback when it can't), and so does the way
	// back.
	const query = $derived(new URLSearchParams(data.attribution).toString());
	const stickersHref = $derived(query ? `/stickers?${query}` : '/stickers');
	const homeHref = $derived(query ? `/?${query}` : '/');

	// "Get stickers!" grows the star over the left of the page, and the stickers form appears on it; the URL says
	// /stickers (shallow routing), and the button turns into "Close" in place. Close, Back, Escape or a click outside the
	// star shrinks it again. /stickers itself (a reload, a shared link, no JavaScript, narrow screens) is this page with
	// the star already open.
	const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	const open = $derived(page.state.stickersOpen ?? (page.params.panel === 'stickers' || Boolean(form?.stickers)));
	let stickersButton: HTMLAnchorElement | undefined = $state();
	let star: SVGPathElement | undefined = $state();
	let below: HTMLElement | undefined = $state();

	// The star's size and the curved words' angle move on springs, so they carry their speed into whatever comes next
	// (closing halfway through opening just turns around). The size spring works in log scale: each doubling takes the
	// same time, so the star's edge crosses the window at an even pace instead of rushing while it's small. Damping below
	// 2 * sqrt(stiffness) overshoots: the star a little (0.7 of that), the words a bit more (0.6).
	const GROWN = Math.log(3.787); // the 3022px star of the design's partial-page frame
	const WIND_UP = Math.log(0.96); // a small dip before it grows
	// svelte-ignore state_referenced_locally (where it starts: open already on /stickers)
	const starGrowth = new Spring(open ? GROWN : 0, { stiffness: 0.09, damping: 0.42 });
	// svelte-ignore state_referenced_locally
	const arcTurn = new Spring(open ? -150 : 0, { stiffness: 0.045, damping: 0.25 }); // degrees, counterclockwise off the window
	// The panel's words and fields come in once the star has nearly grown, however long that took (a slow device's
	// dropped frames can't show them on a half-grown star), and stay until it closes.
	// svelte-ignore state_referenced_locally
	let grown = $state(open);
	$effect(() => {
		if (!open) grown = false;
		else if (starGrowth.current > GROWN - 0.05) grown = true; // (95% of its size)
	});

	onMount(() => {
		const stopKeeping = keepPlaceOnResize();
		const stopSettling = settleWhenHidden(starGrowth, arcTurn);
		return () => (stopKeeping(), stopSettling());
	});
	// Opening and closing.
	$effect(() => {
		const instant = reducedMotion();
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
	/** Closes the star: Back, if it was opened here; else (it opened with the page) on to the plain landing page. */
	function closeStickers(event?: MouseEvent) {
		if (event && (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
		event?.preventDefault();
		if (page.state.stickersOpen) history.back();
		else pushState(homeHref, { stickersOpen: false });
	}

	// Opening moves focus into the form; closing (Back, Escape or a click outside the star) brings it back to the button.
	// (Not on touchscreens: there, focusing would throw up the keyboard and shove the page around.)
	const focusFirstField: Attachment<HTMLInputElement> = (input) => {
		if (!matchMedia('(pointer: coarse)').matches) input.focus({ preventScroll: true });
		return () => stickersButton?.focus({ preventScroll: true });
	};
	function closeOnClickOutside(event: MouseEvent) {
		if (!open || event.defaultPrevented) return; // (the click that opened it was prevented)
		const target = event.target as Element;
		if (target.closest('.landing-stickers-panel, .landing-stickers-button, .landing-header')) return;
		// On the star counts as inside, by its shape (the browser doesn't hit-test it outside its corner's box).
		if (star && insideShape(star, event.clientX, event.clientY)) return;
		closeStickers();
	}

	// The header's white copy shows only where the star covers it: whenever the star isn't small, it's cut to the star's
	// outline, from the star's own corners as they're drawn (turned and scaled), every frame while it's out (it keeps
	// turning). So the partners wipe from dark to white as the pink passes over them.
	const STAR_CORNERS = [...STAR_PATH.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => ({ x: +x, y: +y }));
	const starIsOut = $derived(open || Math.abs(starGrowth.current) > 0.003);
	const starScale = $derived(Math.exp(starGrowth.current));
	const clipToStar: Attachment<HTMLElement> = (copy) => {
		if (!starIsOut) {
			copy.style.clipPath = '';
			return;
		}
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
<!-- iPhones only show a button's pressed look (:active) when something on the page listens for touches. -->
<svelte:document ontouchstart={() => {}} />

<!-- star-out: the star is grown or growing, so the floating word stays under it (landing.css's layers). -->
<div class={['landing', { 'star-out': starIsOut }]}>
	<!-- Wide screens: logo top left, partners top right. Narrow screens: stacked and centered. -->
	<LandingHeader />
	<!-- The header again with white partners (the logo hidden), over the real one but cut down to only where the star
	     covers it (clipToStar). Decorative: the real header is the one people use. -->
	<div class="landing-header-white" aria-hidden="true" inert {@attach clipToStar}>
		<LandingHeader inverted />
	</div>

	<!-- Under the grown star, the page waits (inert) until the stickers panel closes. -->
	<main class="landing-hero" inert={open}>
		<!-- Each letter of "explorable" is placed and tilted as designed (landing.css); floating-word.ts makes them
		     float. The letters must touch: no whitespace between the spans. -->
		<h1 class="landing-headline">
			<span class="landing-line landing-line--first">
				<span>Make an</span>
				<!-- prettier-ignore -->
				<span class="landing-word"><span class="landing-explorable floating-word" {@attach floatingWord()}>{#each LETTERS as letter, i (i)}<span>{letter}</span>{/each}{@html inlineSvg(cursorSvg, 'landing-cursor')}</span><span>,</span></span>
			</span>
			<span class="landing-line">get free prizes!</span>
		</h1>
		<p class="landing-copy">
			Build an interactive website that explains <em>anything</em>, and earn free prizes like stickers, thermal
			printers, and an <a href="#hackathon">all-expenses-paid hackathon trip</a>.
		</p>

		<!-- Signs up with just the email (+page.server.ts, the same as the hackathon trip's box); works without
		     JavaScript too. ref/utm ride along. Done, the field and button become one blue box that says so; a problem
		     shows in place of the fine print. The trails are inline SVGs, so landing.css can make their dashes flow. -->
		<form method="post" action="?/rsvp" class="landing-form" use:enhance>
			{@html inlineSvg(trailLeftSvg, 'landing-trail landing-trail--left')}
			{#if rsvp.done}
				<p class="landing-form-done" role="status">You're in!</p>
			{:else}
				<label for="landing-email" class="visually-hidden">Email</label>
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
				{#each Object.entries(data.attribution) as [key, value] (key)}<input type="hidden" name={key} {value} />{/each}
				<button type="submit" {@attach buttonSound(SOUNDS.ps5Dull)}>RSVP!</button>
			{/if}
			{@html inlineSvg(trailRightSvg, 'landing-trail landing-trail--right')}
		</form>
		<!-- The fine print: when it launches, and who it's for; a problem shows in its place. -->
		<div class="landing-fine" id="landing-fine" aria-live="polite">
			{#if rsvp.error}
				<p>{rsvp.error}</p>
			{:else}
				<p>RSVP to get notified when we launch on <strong>{Program.LAUNCH_DATE}.</strong></p>
				<p>For all teens aged 13&ndash;18, worldwide.</p>
			{/if}
		</div>
		{#if Program.TEACHER_GUIDE}
			<p class="landing-teacher">
				<a href={Program.TEACHER_GUIDE} target="_blank" rel="noopener">Teacher? See our edu resources &rarr;</a>
			</p>
		{/if}
	</main>

	<!-- Stickers stuck down on the page itself (on the floating words' layer: landing.css), under the star while it's
	     out (before it here, for that). -->
	<StickerLayer scope="landing" name="page" under={() => (starIsOut ? star : undefined)} />

	<!-- Wide screens: a spiky badge in the bottom-left corner, drawn in design pixels from the page's bottom. Narrow
	     screens: a plain block under the form. -->
	<section
		class={['landing-stickers', { 'is-open': open }]}
		aria-labelledby={open ? 'landing-stickers-panel-heading' : 'landing-stickers-heading'}
	>
		<!-- The star, drawn in slices (landing-badge.ts says why), each a small SVG around the star's center that draws
		     outside itself; they all turn and grow together. Over them, the whole star, unseen: the shape that catches clicks, cuts
		     the header's white copy and holds stickers (`star`). -->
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
			<!-- The curved words (landing-badge.ts), twice: the outline layer, then the letters over it. -->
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
			id="badge-flag-guy"
			scope="landing"
			src={flagGuy}
			width={528}
			height={545}
			class="landing-sticker landing-sticker--flag-guy"
		/>
		<p class="landing-stickers-copy">Get <strong>free stickers</strong> by submitting your Hour of AI project!</p>
		<!-- Open, it's the way out, in the same place. (On narrow screens it stays under the sheet looking as it did, still
		     saying "Get stickers!": landing.css.) -->
		<a
			href={open ? homeHref : stickersHref}
			class="landing-stickers-button"
			bind:this={stickersButton}
			onclick={open ? closeStickers : openStickers}
		>
			<span>{open ? 'Close' : 'Get stickers!'}</span>
		</a>
		<Sticker
			id="badge-log-on"
			scope="landing"
			src={logOn}
			width={416}
			height={699}
			class="landing-sticker landing-sticker--log-on"
			holo
		/>
		<Sticker
			id="badge-japanese"
			scope="landing"
			src={hackClubJapanese}
			width={700}
			height={432}
			class="landing-sticker landing-sticker--japanese"
		/>
		<!-- Stickers stuck down on the small star: they slide away with the badge and come back with it. -->
		<StickerLayer scope="landing" name="badge" zone={() => star} />

		<!-- The grown star's form (the grow transition), placed in design pixels like the rest of the callout. It posts to
		     /stickers, which shows any problems on its own page. -->
		{#if open}
			<!-- (Narrow screens: the dimmed page behind the sheet; a tap on it closes it, as a click outside the star does.) -->
			<div class="landing-stickers-backdrop" out:fade={{ duration: 160 }}></div>
			<div class={['landing-stickers-panel', { 'is-grown': grown }]} out:fade={{ duration: 160 }}>
				<!-- (Narrow screens, where the panel is a sheet over the page: its own way out, at its top.) -->
				<button type="button" class="landing-stickers-sheet-close" onclick={() => closeStickers()}>Close</button>
				<p class="landing-stickers-panel-kicker">For teens (13&ndash;18):</p>
				<h2 id="landing-stickers-panel-heading" class="landing-stickers-panel-headline">
					Get free stickers by submitting your Hour of AI project!
				</h2>
				<p class="landing-stickers-panel-copy">
					Welcome to Hack Club!<br /><br />
					Submit the link to your Hour of AI project, and we'll send you stickers and swag &mdash;
					<strong>completely for free</strong> :)
				</p>
				<form method="post" action="?/stickers" class="landing-stickers-panel-form" use:enhance>
					{#each Object.entries(data.attribution) as [key, value] (key)}
						<input type="hidden" name={key} {value} />
					{/each}
					<label for="signup_email" class="visually-hidden">Email</label>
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
					<label for="signup_project_link" class="visually-hidden">Hour of AI project link</label>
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
					<!-- A problem shows here, between the fields and the button, in room kept for one line (landing.css), so
					     the button doesn't move down onto "Close": one at a time (both fields are still marked). -->
					<p class="landing-stickers-problem" role="alert">
						{#if stickers?.duplicate}
							<span>Already signed up. <a href="/status">Log in</a> to see or edit it.</span>
						{:else if stickers?.errors.email}
							<span id="signup_email_error">{stickers.errors.email}</span>
						{:else if stickers?.errors.project_link}
							<span id="signup_project_link_error">{stickers.errors.project_link}</span>
						{/if}
					</p>
					<button type="submit" {@attach buttonSound(SOUNDS.ps5Dull)}>Get stickers!</button>
				</form>
				<Sticker
					id="panel-log-on"
					scope="landing"
					src={logOn}
					width={416}
					height={699}
					class="landing-panel-sticker--log-on"
					holo
				/>
				<Sticker
					id="panel-flag-guy"
					scope="landing"
					src={flagGuy}
					width={528}
					height={545}
					class="landing-panel-sticker--flag-guy"
				/>
				<Sticker
					id="panel-japanese"
					scope="landing"
					src={hackClubJapanese}
					width={700}
					height={432}
					class="landing-panel-sticker--japanese"
				/>
				<!-- Stickers stuck down on the grown star: they come and go with it. -->
				<StickerLayer scope="landing" name="panel" zone={() => star} />
			</div>
		{/if}
	</section>

	<img src={foliageLeft} alt="" class="landing-foliage landing-foliage--left" width="612" height="912" />
	<img src={foliageRight} alt="" class="landing-foliage landing-foliage--right" width="973" height="912" />
</div>

<!-- Below the fold (src/lib/below): the rest of the design's long frame, section by section. -->
<div class="below" bind:this={below}>
	<WhatIsAnExplorable />
	<SomeExamples />
	<StartExploring />
	<HackathonTrip emailMaxLength={data.emailMaxLength} attribution={data.attribution} email={data.email} {rsvp} />
	<WhosHackClub />
	<Faq />
	<WhatWillYouExplore emailMaxLength={data.emailMaxLength} attribution={data.attribution} email={data.email} {rsvp} />
	<LandingFooter />
	<!-- Stickers carried down past the hero are stuck down here, over all of it (below.css). -->
	<StickerLayer scope="landing" name="below" zone={() => below} />
</div>
