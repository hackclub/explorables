<script lang="ts">
	import '#lib/styles/stickers-shared.css';
	import type { Attachment } from 'svelte/attachments';
	import { registerSticker } from '#lib/stickers/controller.ts';
	import { type StuckSticker, stickers } from '#lib/stickers/state.svelte.ts';

	type Props = {
		/** unique per page */
		id: string;
		scope: string;
		src: string;
		width: number;
		height: number;
		class?: string;
		/** shiny all over, or a url of a mask the sticker's size, opaque where it shines */
		holo?: boolean | string;
		/** set when drawn in a sticker layer */
		stuck?: StuckSticker;
	};
	let { id, scope, src, width, height, class: className, holo, stuck }: Props = $props();

	const gone = $derived(!stuck && stickers.peeled[id]);
	const register: Attachment<HTMLElement> = (el) => {
		const img = el.querySelector('img');
		if (!img) return;
		return registerSticker({ el, img, id, scope, src, holo });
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
