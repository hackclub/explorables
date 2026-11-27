<script lang="ts">
	// The landing page: the RSVP above the fold. Nothing below the fold yet. The headline is real text, with "explorable"
	// built letter by letter.
	import '#lib/styles/landing.css';
	import cursorSvg from '#lib/assets/images/landing/cursor.svg?raw';
	import foliageLeft from '#lib/assets/images/landing/foliage-left.webp';
	import foliageRight from '#lib/assets/images/landing/foliage-right.webp';
	import hackClubFlag from '#lib/assets/images/landing/hack-club-flag.svg';
	import hourOfAi from '#lib/assets/images/landing/hour-of-ai.png';
	import codeAi from '#lib/assets/images/landing/codeai.svg';
	import logo from '#lib/assets/images/landing/logo.png';
	import openAi from '#lib/assets/images/landing/openai.svg';
	import trailLeftSvg from '#lib/assets/images/landing/trail-left.svg?raw';
	import trailRightSvg from '#lib/assets/images/landing/trail-right.svg?raw';
	import Head from '#lib/components/Head.svelte';
	import { inlineSvg } from '#lib/inline-svg.ts';
	import { startExplorable } from '#lib/landing/explorable.ts';
	import { Program } from '#lib/program.ts';
	import { buttonSound, SOUNDS } from '#lib/sounds.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const LETTERS = [...'explorable'];
</script>

<Head />
<!-- iPhones only show a button's pressed look (:active) when something on the page listens for touches. -->
<svelte:document ontouchstart={() => {}} />

<div class="landing">
	<header class="landing-header">
		<!-- Wide screens: logo top left, partners top right. Narrow screens: stacked and centered. -->
		<!-- The logo's "Hack Club" banner is its own link (an overlay sized in % of the image, so it scales with it). -->
		<div class="landing-logo">
			<a href="/"><img src={logo} alt={Program.NAME} width="1078" height="328" /></a>
			<a href="https://hackclub.com" class="landing-logo-flag"><span class="visually-hidden">Hack Club</span></a>
		</div>
		<div class="landing-partners">
			<p>in partnership with</p>
			<ul>
				<li><a href="https://hourofai.org"><img src={hourOfAi} alt="Hour of AI" width="940" height="165" /></a></li>
				<li><a href="https://code.org"><img src={codeAi} alt="CodeAI" width="591" height="100" /></a></li>
				<li><a href="https://openai.com"><img src={openAi} alt="OpenAI" width="848" height="228" /></a></li>
			</ul>
		</div>
	</header>

	<main class="landing-hero">
		<a href="https://hackclub.com" class="landing-flag">
			<img src={hackClubFlag} alt="Hack Club" width="191" height="67" />
		</a>
		<p class="landing-kicker">For teens (13&ndash;18):</p>
		<!-- Each letter of "explorable" is placed and tilted as designed (landing.css); explorable.ts makes them
		     float. The letters must touch: no whitespace between the spans. -->
		<h1 class="landing-headline">
			<span class="landing-line landing-line--first">
				<span>Make an</span>
				<!-- prettier-ignore -->
				<span class="landing-word"><span class="landing-explorable" {@attach startExplorable}>{#each LETTERS as letter, i (i)}<span>{letter}</span>{/each}{@html inlineSvg(cursorSvg, 'landing-cursor')}</span><span>,</span></span>
			</span>
			<span class="landing-line">get free prizes!</span>
		</h1>
		<p class="landing-copy">
			Build an interactive website that explains <em>anything</em>, and earn free prizes like stickers, 3D printers, and
			a flight to a hackathon.
		</p>
		<p class="landing-copy">RSVP to get notified when we launch on <strong>December 7.</strong></p>

		<!-- A GET, so it works without JavaScript or cookies; ref/utm ride along. The trails are inline SVGs, so
		     landing.css can make their dashes flow. For now the button goes nowhere (what it leads to isn't built yet):
		     it's a plain button, and Enter in the field does nothing. Without JavaScript, Enter still goes to /signup. -->
		<form method="get" action="/signup" class="landing-form" onsubmit={(e) => e.preventDefault()}>
			{@html inlineSvg(trailLeftSvg, 'landing-trail landing-trail--left')}
			<label for="landing-email" class="visually-hidden">Email</label>
			<input
				id="landing-email"
				type="email"
				name="email"
				placeholder="you@email.com"
				autocomplete="email"
				required
				maxlength={data.emailMaxLength}
				value={data.email ?? ''}
			/>
			{#each Object.entries(data.attribution) as [key, value] (key)}<input type="hidden" name={key} {value} />{/each}
			<!-- Make it type="submit" again once the RSVP leads somewhere. -->
			<button type="button" {@attach buttonSound(SOUNDS.ps5Dull)}>RSVP!</button>
			{@html inlineSvg(trailRightSvg, 'landing-trail landing-trail--right')}
		</form>
		<p class="landing-fine">For all teens aged 13&ndash;18, worldwide.</p>
	</main>

	<img src={foliageLeft} alt="" class="landing-foliage landing-foliage--left" width="612" height="912" />
	<img src={foliageRight} alt="" class="landing-foliage landing-foliage--right" width="973" height="912" />
</div>
