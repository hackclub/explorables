<script lang="ts">
	import './below.css';
	import './hackclub.css';
	import type { Picture } from '@sveltejs/enhanced-img';
	import hackClubInsideRim from '#lib/assets/images/stickers/hack-club/hack-club-inside-rim.webp';
	import trailLeft from '#lib/assets/images/below/trail-who-left.svg?raw';
	import trailRight from '#lib/assets/images/below/trail-who-right.svg?raw';
	import PartnerLogos from '#lib/components/PartnerLogos.svelte';
	import Sticker from '#lib/components/Sticker.svelte';
	import { inlineSvg } from '#lib/inline-svg.ts';
	import { STICKER_IMAGES as IMAGES } from '#lib/stickers/images.ts';

	// w matches the sticker's --width in hackclub.css
	const STICKERS: { id: string; src: Picture; side: 'left' | 'right'; w: number; holo?: string }[] = [
		{ id: 'cd-player', src: IMAGES.cdPlayer, side: 'left', w: 336 },
		{ id: 'stay-determined', src: IMAGES.stayDetermined, side: 'left', w: 256 },
		{ id: 'tamagotchi', src: IMAGES.tamagotchi, side: 'left', w: 256.2 },
		{ id: 'hack-club-inside', src: IMAGES.hackClubInside, side: 'left', w: 199, holo: hackClubInsideRim },
		{ id: 'enjoy-hack-club', src: IMAGES.enjoyHackClub, side: 'left', w: 288 },
		{ id: 'japanese', src: IMAGES.japanese, side: 'right', w: 342 },
		{ id: 'hack-to-the-future', src: IMAGES.hackToTheFuture, side: 'right', w: 317.9 },
		{ id: 'ramen', src: IMAGES.ramen, side: 'right', w: 332 },
		{ id: 'house', src: IMAGES.house, side: 'right', w: 311 }
	];
	const STATS = [
		{ number: '4,000+', label: 'high schoolers participated' },
		{ number: '100,000+', label: 'hours of creative building submitted' },
		{ number: '22,000+', label: 'prizes shipped to 48 US states and 123 countries' }
	];
</script>

<section id="hack-club" class="below-section below-who" aria-labelledby="who-heading" style:--h="2536">
	{@html inlineSvg(trailLeft, 'below-edge below-edge--left below-trail below-who-trail--left')}
	{@html inlineSvg(trailRight, 'below-edge below-edge--right below-trail below-who-trail--right')}
	<div class="below-frame">
		<h2 id="who-heading" class="at below-heading below-who-heading" style:--x="503" style:--y="390" style:--width="921">
			Who's <a href="https://hackclub.com" target="_blank" rel="noopener" class="below-who-hc">Hack Club</a>?
		</h2>
		<div class="at below-copy below-who-copy" style:--x="380" style:--y="528" style:--width="1166">
			<p>
				<a href="https://hackclub.com" target="_blank" rel="noopener" class="below-who-hc">
					<strong>Hack Club</strong>
				</a> is a 501(c)(3) nonprofit that provides in-person experiences and physical rewards to encourage more students
				to build and publish engineering projects.
			</p>
			<p>
				We're a network of 100,000+ high schoolers in 119 countries, and a global community of teenage makers who learn
				to code by actually building things. You learn by shipping real projects, getting stuck, asking for help, and
				figuring it out together.
			</p>
			<p>Everyone's welcome, and nobody needs experience to start.</p>
		</div>
		<p class="at below-small below-who-more" style:--x="380" style:--y="990" style:--width="1166">
			Curious about <a href="https://hackclub.com" target="_blank" rel="noopener">Hack Club</a>? Learn more about our
			<a href="https://hackclub.com/philosophy/" target="_blank" rel="noopener">philosophy</a>,
			<a href="https://hackclub.com/philanthropy/" target="_blank" rel="noopener">donors</a>, or
			<a href="https://hackclub.com/programs" target="_blank" rel="noopener">other programs</a>.
		</p>

		<h3 class="at below-who-subheading" style:--x="388" style:--y="1215" style:--width="1151">
			Trusted by hundreds of schools and students
		</h3>
		<p class="at below-copy below-who-copy" style:--x="380" style:--y="1287" style:--width="1166">
			Previously, we ran
			<a class="below-who-link" href="https://stardance.hackclub.com" target="_blank" rel="noopener">
				Hack Club Stardance
			</a>, our flagship summer online challenge. Here's what happened.
		</p>
		<ul class="at below-who-stats" style:--x="388" style:--y="1419" style:--width="1144">
			{#each STATS as stat (stat.number)}
				<li>
					<strong>{stat.number}</strong>
					<span class="below-small">{stat.label}</span>
				</li>
			{/each}
		</ul>

		<h3 class="at below-who-subheading" style:--x="503" style:--y="1876" style:--width="921">
			Supported by our partners
		</h3>
		<p class="at below-copy below-who-copy" style:--x="380" style:--y="1965" style:--width="1166">
			The Hack Club Explorables Challenge is run in partnership with Hour of AI, the global movement introducing
			millions of students to AI and computer science.
		</p>
		<div class="at below-who-partners" style:--x="344" style:--y="2130" style:--width="1232"><PartnerLogos lazy /></div>
	</div>
	<!-- after the frame, so they're over it -->
	{#each STICKERS as sticker (sticker.id)}
		<Sticker
			id="who-{sticker.id}"
			scope="landing"
			src={sticker.src}
			sizes="(max-width: 1119px) 1px, (min-width: 1920px) {Math.ceil(sticker.w)}px, {(sticker.w / 19.2).toFixed(2)}vw"
			class="below-who-sticker below-who-sticker--{sticker.side} below-who-sticker--{sticker.id}"
			holo={sticker.holo}
		/>
	{/each}
</section>
