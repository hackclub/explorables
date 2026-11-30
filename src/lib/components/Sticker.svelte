<script lang="ts">
	// One of the sticker pictures (landing page and /stickers), decorative. Stickers stick: they sit still. Hovering one
	// catches a soft light where the pointer is, and pressing and holding one peels it off so it can be stuck down
	// somewhere else (stickers/controller.ts does that, for every sticker at once). Without JavaScript they just sit there.
	//
	// On its spot, the page's own class (`class`) places, sizes and tilts it. Once someone has peeled it off, it's gone
	// from its spot for good (its spot reappearing, say when the landing page's panel opens again, leaves it out): it's in
	// its page's sticker layer instead (StickerLayer.svelte), drawn there from `stuck`. Styles: stickers-shared.css.
	import '#lib/styles/stickers-shared.css';
	import type { Attachment } from 'svelte/attachments';
	import { registerSticker } from '#lib/stickers/controller.ts';
	import { type StuckSticker, stickers } from '#lib/stickers/state.svelte.ts';

	type Props = {
		/** Unique on the page, for keeping track of where it's been stuck. */
		id: string;
		/** Which page's sticker layer it goes to once moved. */
		scope: string;
		src: string;
		width: number;
		height: number;
		class?: string;
		/** Shiny: all of it (true), or only part of it (a mask picture of that part, the sticker's size: opaque where it shines). */
		holo?: boolean | string;
		/** Set for a sticker drawn in its page's sticker layer, where someone stuck it. */
		stuck?: StuckSticker;
	};
	let { id, scope, src, width, height, class: className, holo = false, stuck }: Props = $props();

	const gone = $derived(!stuck && stickers.peeled[id]);
	const register: Attachment<HTMLElement> = (el) => {
		const img = el.querySelector('img');
		if (!img) return;
		return registerSticker({ el, img, id, scope, src, holo, stuck: Boolean(stuck) });
	};
</script>

{#if !gone}
	<span
		class={['sticker', className, { 'sticker--holo': holo === true, 'sticker--holo-part': typeof holo === 'string' }]}
		style:--sticker-image={`url("${src}")`}
		style:--holo-mask={typeof holo === 'string' ? `url("${holo}")` : undefined}
		style:visibility={stickers.carrying === id ? 'hidden' : undefined}
		style:left={stuck && `calc(${stuck.x - stuck.w / 2} * var(--u, 1px))`}
		style:top={stuck && `calc(${stuck.y - stuck.h / 2} * var(--u, 1px))`}
		style:width={stuck && `calc(${stuck.w} * var(--u, 1px))`}
		style:height={stuck && `calc(${stuck.h} * var(--u, 1px))`}
		style:rotate={stuck && `${stuck.rotate}deg`}
		style:z-index={stuck?.order}
		aria-hidden="true"
		{@attach register}
	>
		<img {src} alt="" {width} {height} draggable="false" />
	</span>
{/if}
