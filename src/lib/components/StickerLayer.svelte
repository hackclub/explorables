<script lang="ts">
	// A place stickers can be stuck down: the page itself, or something on it (`zone`: a shape, like the landing page's
	// star, or an element and everything after it down the page). A sticker let go with its middle inside a zone goes on that zone's layer, and moves,
	// shows and hides with it; anywhere else, it goes on the page's own layer (the one without a zone). It covers its box but takes no
	// clicks; stickers/controller.ts finds the stickers in it. Each page places its layers (landing.css).
	import type { Attachment } from 'svelte/attachments';
	import { registerLayer } from '#lib/stickers/controller.ts';
	import { stickers } from '#lib/stickers/state.svelte.ts';
	import Sticker from './Sticker.svelte';

	type Props = {
		scope: string;
		name: string;
		zone?: () => Element | null | undefined;
		/** A shape lying over this layer right now: its stickers can't be picked up through it. */
		under?: () => SVGGeometryElement | null | undefined;
	};
	let { scope, name, zone, under }: Props = $props();
	const placed = $derived(
		Object.values(stickers.stuck).filter((sticker) => sticker.scope === scope && sticker.layer === name)
	);
	const register: Attachment<HTMLElement> = (el) => registerLayer({ el, scope, name, zone, under });
</script>

<div class="sticker-layer" data-sticker-scope={scope} data-sticker-layer={name} {@attach register}>
	{#each placed as sticker (sticker.id)}
		<Sticker
			id={sticker.id}
			{scope}
			src={sticker.src}
			width={sticker.naturalWidth}
			height={sticker.naturalHeight}
			holo={sticker.holo}
			stuck={sticker}
		/>
	{/each}
</div>
