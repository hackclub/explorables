<script lang="ts">
	import { page } from '$app/state';
	// scripts/og-image.js shoots this into static/og-image.png
	import '#lib/styles/landing.css';
	import cursorSvg from '#lib/assets/images/landing/cursor.svg?raw';
	import foliageLeft from '#lib/assets/images/landing/foliage-left.png';
	import foliageRight from '#lib/assets/images/landing/foliage-right.png';
	import flower from '#lib/assets/images/stickers/explorables/flower.png';
	import kite from '#lib/assets/images/stickers/explorables/kite.png';
	import pinwheel from '#lib/assets/images/stickers/explorables/pinwheel.png';
	import Head from '#lib/components/Head.svelte';
	import LandingHeader from '#lib/components/LandingHeader.svelte';
	import { inlineSvg } from '#lib/inline-svg.ts';
	import { ARC_PATH, STAR_PATH } from '#lib/landing-badge.ts';
	import { Program } from '#lib/program.ts';

	const LETTERS = [...'explorable'];
	const [before, after] = Program.DESCRIPTION.split('anything');
</script>

<Head title="Link preview" />

<div class="landing og-image">
	<LandingHeader />
	<main class="landing-hero">
		<h1 class="landing-headline">
			<span class="landing-line landing-line--first">
				<span>Make an</span>
				<!-- prettier-ignore -->
				<span class="landing-word"><span class="landing-explorable">{#each LETTERS as letter, i (i)}<span>{letter}</span>{/each}{@html inlineSvg(cursorSvg, 'landing-cursor')}</span><span>,</span></span>
			</span>
			<span class="landing-line">get free prizes!</span>
		</h1>
		<p class="landing-copy">{before}<em>anything</em>{after}</p>
		{#if !page.data.platform}
			<p class="landing-copy">RSVP to get notified when we launch on <strong>{Program.LAUNCH_DATE}.</strong></p>
		{/if}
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
		<img src={kite} alt="" class="landing-sticker landing-sticker--kite" width="693" height="720" />
		<img src={flower} alt="" class="landing-sticker landing-sticker--flower" width="720" height="717" />
		<p class="landing-stickers-copy">Get <strong>free stickers</strong> by submitting your Hour of AI project!</p>
		<img src={pinwheel} alt="" class="landing-sticker landing-sticker--pinwheel" width="576" height="720" />
	</section>
	<img src={foliageLeft} alt="" class="landing-foliage landing-foliage--left" width="612" height="912" />
	<img src={foliageRight} alt="" class="landing-foliage landing-foliage--right" width="973" height="912" />
</div>

<style>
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
