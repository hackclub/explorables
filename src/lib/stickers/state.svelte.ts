import type { Picture } from '@sveltejs/enhanced-img';

// module state is shared across server renders, so only the browser writes it

export type StuckSticker = {
	id: string;
	scope: string;
	layer: string;
	src: Picture;
	sizes: string;
	holo?: boolean | string;
	// center from the layer's top left and size, in design pixels (--u)
	x: number;
	y: number;
	w: number;
	h: number;
	rotate: number;
	order: number;
};

export const stickers = $state({
	stuck: {} as Record<string, StuckSticker>,
	peeled: {} as Record<string, true>,
	carrying: null as string | null,
	order: 0
});
