<script lang="ts">
	import './below.css';
	import './trip.css';
	import photo1 from '#lib/assets/images/below/trip-photo-1.webp';
	import photo2 from '#lib/assets/images/below/trip-photo-2.webp';
	import photo3 from '#lib/assets/images/below/trip-photo-3.webp';
	import photo4 from '#lib/assets/images/below/trip-photo-4.webp';
	import photo5 from '#lib/assets/images/below/trip-photo-5.webp';
	import photo6 from '#lib/assets/images/below/trip-photo-6.webp';
	import photo7 from '#lib/assets/images/below/trip-photo-7.webp';
	import trailLeft from '#lib/assets/images/below/trail-trip-left.svg?raw';
	import trailRight from '#lib/assets/images/below/trail-trip-right.svg?raw';
	import { inlineSvg } from '#lib/inline-svg.ts';
	import type { ComponentProps } from 'svelte';
	import EmailSignup from './EmailSignup.svelte';

	type Props = Pick<ComponentProps<typeof EmailSignup>, 'emailMaxLength' | 'attribution' | 'email' | 'rsvp'>;
	let { emailMaxLength, attribution, email, rsvp }: Props = $props();

	const PHOTOS: { src: string; x: number; y: number; w: number; h: number; edge?: 'left' | 'right' }[] = [
		{ src: photo1, x: 0, y: 1221.9, w: 362.9, h: 332.7, edge: 'right' },
		{ src: photo2, x: 1290.5, y: 1286.6, w: 479.4, h: 426.2 },
		{ src: photo3, x: 664.2, y: 1287, w: 422.9, h: 368.4 },
		{ src: photo4, x: 309.6, y: 1315.4, w: 424.8, h: 289.5 },
		{ src: photo5, x: 961.8, y: 1392.4, w: 413.4, h: 270.1 },
		{ src: photo6, x: 0, y: 1014.5, w: 333.1, h: 391.3, edge: 'left' },
		{ src: photo7, x: 0, y: 1259.8, w: 421.7, h: 406.1, edge: 'left' }
	];
</script>

<section id="hackathon" class="below-section trip" aria-labelledby="trip-heading" style:--h="1429">
	<div class="below-dashes" style:--y="227" style:--color="#000"></div>
	<div class="below-frame">
		<p class="at trip-wait" style:--x="0" style:--y="62" style:--width="1920">
			<span>Wait...</span>
			<span>Did someone say...</span>
		</p>
		<h2 id="trip-heading" class="trip-heading">
			<span class="at trip-heading-small" style:--x="597" style:--y="359" style:--width="726">ALL-EXPENSES-PAID</span>
			<span class="at trip-heading-big" style:--x="95" style:--y="445" style:--width="1731">HACKATHON TRIP?</span>
		</h2>
		<p class="at below-copy trip-copy" style:--x="519" style:--y="716" style:--width="846">
			The top 50 participants* will be invited to an all-expenses-paid hackathon in <strong>San Francisco</strong> in
			<strong>March 2027</strong> &mdash; flights, food, and lodging covered.<br /><br />
			Sign up to learn more.
		</p>
		<EmailSignup
			id="trip-email"
			label="Count me in!"
			describedBy="trip-fine"
			{emailMaxLength}
			{attribution}
			{email}
			{rsvp}
			class="at trip-form"
			style="--x: 541; --y: 995; --width: 846"
		/>
		<p
			class="at below-small trip-fine"
			id="trip-fine"
			style:--x="537"
			style:--y="1141"
			style:--width="846"
			aria-live="polite"
		>
			{rsvp.error ?? '*US participants only. (But all teens worldwide can still get prizes!)'}
		</p>
	</div>
	{@html inlineSvg(trailLeft, 'edge edge--left below-trail trip-trail--left')}
	{@html inlineSvg(trailRight, 'edge edge--right below-trail trip-trail--right')}
	<div class="trip-photos">
		{#each PHOTOS as photo (photo.src)}
			<img
				src={photo.src}
				alt=""
				class={photo.edge ? `edge edge--${photo.edge}` : 'trip-photo'}
				style:--x={photo.x}
				style:--y={photo.y}
				style:--width={photo.w}
				width={photo.w}
				height={photo.h}
				loading="lazy"
			/>
		{/each}
	</div>
</section>
