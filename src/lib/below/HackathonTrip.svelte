<script lang="ts">
	import { page } from '$app/state';
	import './below.css';
	import './trip.css';
	import trailLeft from '#lib/assets/images/below/trail-trip-left.svg?raw';
	import trailRight from '#lib/assets/images/below/trail-trip-right.svg?raw';
	import { inlineSvg } from '#lib/inline-svg.ts';
	import type { ComponentProps } from 'svelte';
	import EmailSignup from './EmailSignup.svelte';
	import type { Picture } from '@sveltejs/enhanced-img';

	type Props = Pick<ComponentProps<typeof EmailSignup>, 'emailMaxLength' | 'attribution' | 'email' | 'rsvp'>;
	let { emailMaxLength, attribution, email, rsvp }: Props = $props();

	const PICTURES = import.meta.glob<Picture>('/src/lib/assets/images/below/trip-photo-*.webp', {
		eager: true,
		import: 'default',
		query: { enhanced: true, w: '96;160;240;360;480;720;960', format: 'avif;webp' }
	});
	// the one-column layout's grid has 4, 3, 2 or 1 columns
	const sizes = (width: number) =>
		[
			`(min-width: 1120px) calc(${width} * min(1px, 100vw / 1920))`,
			'(min-width: 40rem) calc((min(100vw - 5rem, 37.5rem) - 3rem) / 4)',
			'(min-width: 31rem) calc((100vw - 7rem) / 3)',
			'(min-width: 22rem) calc((100vw - 6rem) / 2)',
			'calc(100vw - 5rem)'
		].join(', ');
	const PHOTOS: { n: number; x: number; y: number; w: number; edge?: 'left' | 'right' }[] = [
		{ n: 1, x: 0, y: 1221.9, w: 362.9, edge: 'right' },
		{ n: 2, x: 1290.5, y: 1286.6, w: 479.4 },
		{ n: 3, x: 664.2, y: 1287, w: 422.9 },
		{ n: 4, x: 309.6, y: 1315.4, w: 424.8 },
		{ n: 5, x: 961.8, y: 1392.4, w: 413.4 },
		{ n: 6, x: 0, y: 1014.5, w: 333.1, edge: 'left' },
		{ n: 7, x: 0, y: 1259.8, w: 421.7, edge: 'left' }
	];
</script>

<section id="hackathon" class="below-section below-trip" aria-labelledby="trip-heading" style:--h="1429">
	<div class="below-dashes" style:--y="227" style:--color="#000"></div>
	<div class="below-frame">
		<p class="at below-trip-wait" style:--x="0" style:--y="62" style:--width="1920">
			<span>Wait...</span>
			<span>Did someone say...</span>
		</p>
		<h2 id="trip-heading" class="below-trip-heading">
			<span class="at below-trip-heading-small" style:--x="597" style:--y="359" style:--width="726">
				ALL-EXPENSES-PAID
			</span>
			<span class="at below-trip-heading-big" style:--x="95" style:--y="445" style:--width="1731">HACKATHON TRIP?</span>
		</h2>
		<p class="at below-copy below-trip-copy" style:--x="519" style:--y="716" style:--width="846">
			The top 50 participants* will be invited to an all-expenses-paid hackathon in <strong>San Francisco</strong> in
			<strong>March 2027</strong>: flights, food, and lodging covered.<br /><br />
			{page.data.platform ? 'Start building to earn your spot.' : 'Sign up to learn more.'}
		</p>
		<EmailSignup
			id="trip-email"
			label="Count me in!"
			describedBy="trip-fine"
			{emailMaxLength}
			{attribution}
			{email}
			{rsvp}
			class="at below-trip-form"
			style="--x: 541; --y: 995; --width: 846"
		/>
		<p
			class="at below-small below-trip-fine"
			id="trip-fine"
			style:--x="537"
			style:--y="1141"
			style:--width="846"
			aria-live="polite"
		>
			{rsvp.error ?? '*US participants only. (But all teens worldwide can still get prizes!)'}
		</p>
	</div>
	{@html inlineSvg(trailLeft, 'below-edge below-edge--left below-trail below-trip-trail--left')}
	{@html inlineSvg(trailRight, 'below-edge below-edge--right below-trail below-trip-trail--right')}
	<div class="below-trip-photos">
		{#each PHOTOS as photo (photo.n)}
			<enhanced:img
				src={PICTURES[`/src/lib/assets/images/below/trip-photo-${photo.n}.webp`]}
				sizes={sizes(photo.w)}
				alt=""
				class={photo.edge ? `below-edge below-edge--${photo.edge}` : 'below-trip-photo'}
				style:--x={photo.x}
				style:--y={photo.y}
				style:--width={photo.w}
				loading="lazy"
			/>
		{/each}
	</div>
</section>
