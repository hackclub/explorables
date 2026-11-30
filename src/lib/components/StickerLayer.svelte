<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import { type Layer, registerLayer } from '#lib/stickers/controller.ts';
	import { stickers } from '#lib/stickers/state.svelte.ts';
	import Sticker from './Sticker.svelte';

	let { scope, name, zone, under }: Omit<Layer, 'el'> = $props();
	const placed = $derived(
		Object.values(stickers.stuck).filter((sticker) => sticker.scope === scope && sticker.layer === name)
	);
	const register: Attachment<HTMLElement> = (el) => registerLayer({ el, scope, name, zone, under });
</script>

<div class="sticker-layer" {@attach register}>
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
