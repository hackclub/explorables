<script lang="ts">
	// The link preview's picture (og:image, 1200 by 630): the top of the landing page as on a 1920-wide window, at
	// 62.5%, without the sign-up (from the design's "ogimg" frame). Built from the landing page's own styles, pictures
	// and copy (Program), so when the top of the landing page changes, shoot it again: `pnpm og-image`
	// (scripts/og-image.js) writes static/og-image.png. Not a page for people: no footer, not indexed.
	import '#lib/styles/landing.css';
	import cursorSvg from '#lib/assets/images/landing/cursor.svg?raw';
	import foliageLeft from '#lib/assets/images/landing/foliage-left.webp';
	import foliageRight from '#lib/assets/images/landing/foliage-right.webp';
	import hackClubFlag from '#lib/assets/images/landing/hack-club-flag.svg';
	import flagGuy from '#lib/assets/images/stickers/flag-guy.webp';
	import hackClubJapanese from '#lib/assets/images/stickers/hack-club-japanese.webp';
	import logOn from '#lib/assets/images/stickers/log-on.webp';
	import Head from '#lib/components/Head.svelte';
	import LandingHeader from '#lib/components/LandingHeader.svelte';
	import { inlineSvg } from '#lib/inline-svg.ts';
	import { ARC_PATH, STAR_PATH } from '#lib/landing-badge.ts';
	import { Program } from '#lib/program.ts';

	const LETTERS = [...'explorable'];
	// The landing page's copy is the description, word for word, with "anything" in italics.
	const [before, after] = Program.DESCRIPTION.split('anything');
</script>

<Head title="Link preview" />

<div class="landing og-image">
	<LandingHeader />
	<main class="landing-hero">
		<span class="landing-flag"><img src={hackClubFlag} alt="Hack Club" width="191" height="67" /></span>
		<p class="landing-kicker">For teens (13&ndash;18):</p>
		<h1 class="landing-headline">
			<span class="landing-line landing-line--first">
				<span>Make an</span>
				<!-- prettier-ignore -->
				<span class="landing-word"><span class="landing-explorable">{#each LETTERS as letter, i (i)}<span>{letter}</span>{/each}{@html inlineSvg(cursorSvg, 'landing-cursor')}</span><span>,</span></span>
			</span>
			<span class="landing-line">get free prizes!</span>
		</h1>
		<p class="landing-copy">{before}<em>anything</em>{after}</p>
		<p class="landing-copy">RSVP to get notified when we launch on <strong>{Program.LAUNCH_DATE}.</strong></p>
	</main>
	<section class="landing-stickers">
		<svg class="landing-stickers-star" viewBox="-280 680 900 559" aria-hidden="true"><path d={STAR_PATH} /></svg>
		<svg class="landing-stickers-badge" viewBox="-280 680 900 559" aria-hidden="true">
			<path id="og-stickers-arc" d={ARC_PATH} fill="none" />
			<g class="landing-stickers-arc">
				{#each ['outline', 'text'] as layer (layer)}
					<text class="landing-stickers-arc-{layer}">
						<textPath href="#og-stickers-arc" startOffset="55.92%" text-anchor="middle">Finished Hour of AI?</textPath>
					</text>
				{/each}
			</g>
		</svg>
		<img src={flagGuy} alt="" class="landing-sticker landing-sticker--flag-guy" width="528" height="545" />
		<img src={hackClubJapanese} alt="" class="landing-sticker landing-sticker--japanese" width="700" height="432" />
		<p class="landing-stickers-copy">Get <strong>free stickers</strong> by submitting your Hour of AI project!</p>
		<img src={logOn} alt="" class="landing-sticker landing-sticker--log-on" width="416" height="699" />
	</section>
	<img src={foliageLeft} alt="" class="landing-foliage landing-foliage--left" width="612" height="912" />
	<img src={foliageRight} alt="" class="landing-foliage landing-foliage--right" width="973" height="912" />
</div>

<style>
	/* Exactly the picture's size, over everything else, at 62.5% of the design; the badge a little lower than on the
	   page (as drawn), with no button; still, the star not turning. */
	.og-image {
		--u: 0.625px;
		position: fixed;
		z-index: 100;
		top: 0;
		left: 0;
		width: 1200px;
		height: 630px;
		min-height: 0;
		overflow: hidden;
	}
	.og-image :global(.landing-stickers) {
		bottom: calc(-83 * var(--u));
	}
	.og-image :global(.landing-stickers-star) {
		animation: none;
	}
</style>
