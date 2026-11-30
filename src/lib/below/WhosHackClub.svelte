<script lang="ts">
	// "Who's Hack Club?": Hack Club, what it did with Stardance, and the partners, on white (from the design's long frame:
	// its top, y 8769, is this section's 0). Down each side, a dashed trail with Hack Club stickers along it, in the
	// trail's color order (the stickers peel off and stick like the others on the page).
	import './below.css';
	import './hackclub.css';
	import cdPlayer from '#lib/assets/images/stickers/hack-club/cd-player.webp';
	import enjoyHackClub from '#lib/assets/images/stickers/hack-club/enjoy-hack-club.webp';
	import hackClubInside from '#lib/assets/images/stickers/hack-club/hack-club-inside.webp';
	import hackClubInsideRim from '#lib/assets/images/stickers/hack-club/hack-club-inside-rim.webp';
	import hackToTheFuture from '#lib/assets/images/stickers/hack-club/hack-to-the-future.webp';
	import house from '#lib/assets/images/stickers/hack-club/house.webp';
	import japanese from '#lib/assets/images/stickers/hack-club/japanese.webp';
	import ramen from '#lib/assets/images/stickers/hack-club/ramen.webp';
	import stayDetermined from '#lib/assets/images/stickers/hack-club/stay-determined.webp';
	import tamagotchi from '#lib/assets/images/stickers/hack-club/tamagotchi.webp';
	import trailLeft from '#lib/assets/images/below/trail-who-left.svg?raw';
	import trailRight from '#lib/assets/images/below/trail-who-right.svg?raw';
	import PartnerLogos from '#lib/components/PartnerLogos.svelte';
	import Sticker from '#lib/components/Sticker.svelte';
	import { inlineSvg } from '#lib/inline-svg.ts';

	// Each sticker, and its side of the window (its place and tilt, as drawn: hackclub.css). The Hack Club Inside chip's
	// rim is foil: only it shines (holo).
	const STICKERS: { id: string; src: string; side: 'left' | 'right'; w: number; h: number; holo?: string }[] = [
		{ id: 'cd-player', src: cdPlayer, side: 'left', w: 336, h: 200 },
		{ id: 'stay-determined', src: stayDetermined, side: 'left', w: 256, h: 111 },
		{ id: 'tamagotchi', src: tamagotchi, side: 'left', w: 256.2, h: 268.5 },
		{ id: 'hack-club-inside', src: hackClubInside, side: 'left', w: 199, h: 199, holo: hackClubInsideRim },
		{ id: 'enjoy-hack-club', src: enjoyHackClub, side: 'left', w: 288, h: 153 },
		{ id: 'japanese', src: japanese, side: 'right', w: 342, h: 210.7 },
		{ id: 'hack-to-the-future', src: hackToTheFuture, side: 'right', w: 317.9, h: 180.8 },
		{ id: 'ramen', src: ramen, side: 'right', w: 332, h: 257 },
		{ id: 'house', src: house, side: 'right', w: 311, h: 267.7 }
	];
	const STATS = [
		{ number: '4,000+', label: 'high schoolers participated' },
		{ number: '100,000+', label: 'hours of creative building submitted' },
		{ number: '22,000+', label: 'prizes shipped to 48 US states and 123 countries' }
	];
</script>

<section id="hack-club" class="below-section who" aria-labelledby="who-heading" style:--h="2536">
	{@html inlineSvg(trailLeft, 'edge edge--left below-trail who-trail--left')}
	{@html inlineSvg(trailRight, 'edge edge--right below-trail who-trail--right')}
	<div class="below-frame">
		<h2 id="who-heading" class="at below-heading who-heading" style:--x="503" style:--y="390" style:--width="921">
			Who&rsquo;s <a href="https://hackclub.com" target="_blank" rel="noopener" class="who-hc">Hack Club</a>?
		</h2>
		<div class="at below-copy who-copy" style:--x="380" style:--y="528" style:--width="1166">
			<p>
				<a href="https://hackclub.com" target="_blank" rel="noopener" class="who-hc"><strong>Hack Club</strong></a> is a 501(c)(3)
				nonprofit that provides in-person experiences and physical rewards to encourage more students to build and publish
				engineering projects.
			</p>
			<p>
				We&rsquo;re a network of 100,000+ high schoolers in 119 countries, and a global community of teenage makers who
				learn to code by actually building things. You learn by shipping real projects, getting stuck, asking for help,
				and figuring it out together.
			</p>
			<p>Everyone&rsquo;s welcome, and nobody needs experience to start.</p>
		</div>
		<p class="at below-small who-more" style:--x="380" style:--y="990" style:--width="1166">
			Curious about <a href="https://hackclub.com" target="_blank" rel="noopener">Hack Club</a>? Learn more about our
			<a href="https://hackclub.com/philosophy/" target="_blank" rel="noopener"> philosophy </a>,
			<a href="https://hackclub.com/philanthropy/" target="_blank" rel="noopener">donors</a> or
			<a href="https://hackclub.com/programs" target="_blank" rel="noopener">other programs</a>.
		</p>

		<h3 class="at who-subheading" style:--x="388" style:--y="1215" style:--width="1151">
			Trusted by hundreds of schools and students
		</h3>
		<p class="at below-copy who-copy" style:--x="380" style:--y="1287" style:--width="1166">
			Previously, we ran <a class="who-link" href="https://stardance.hackclub.com" target="_blank" rel="noopener">
				Hack Club Stardance
			</a>, our flagship summer online challenge. Here&rsquo;s what happened.
		</p>
		<ul class="at who-stats" style:--x="388" style:--y="1419" style:--width="1144">
			{#each STATS as stat (stat.number)}
				<li>
					<strong>{stat.number}</strong>
					<span class="below-small">{stat.label}</span>
				</li>
			{/each}
		</ul>

		<h3 class="at who-subheading" style:--x="503" style:--y="1876" style:--width="921">Supported by our partners</h3>
		<p class="at below-copy who-copy" style:--x="380" style:--y="1965" style:--width="1166">
			The Hack Club Explorables Challenge is run in partnership with Hour of AI, the global movement introducing
			millions of students to AI and computer science.
		</p>
		<div class="at who-partners" style:--x="344" style:--y="2130" style:--width="1232"><PartnerLogos /></div>
	</div>
	<!-- (After the frame, so they're over it: they can be peeled off where they show.) -->
	{#each STICKERS as sticker (sticker.id)}
		<Sticker
			id="who-{sticker.id}"
			scope="landing"
			src={sticker.src}
			width={Math.round(sticker.w * 2)}
			height={Math.round(sticker.h * 2)}
			class="who-sticker who-sticker--{sticker.side} who-sticker--{sticker.id}"
			holo={sticker.holo}
		/>
	{/each}
</section>
