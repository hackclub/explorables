// Where people have stuck the stickers (controller.ts moves them; Sticker.svelte and StickerLayer.svelte show them).
// Kept for as long as the site is open in the tab, so going to another page and back leaves them where they were. Never
// changed on the server (only the browser moves stickers), so it's empty for every page the server renders.

/** A sticker someone peeled off and stuck down somewhere: drawn by the sticker layer it was dropped on. */
export type StuckSticker = {
	id: string;
	scope: string; // which page
	layer: string; // which of that page's sticker layers (the page itself, or something on it, like the landing page's star)
	src: string;
	naturalWidth: number;
	naturalHeight: number;
	holo: boolean | string;
	// Its center from the layer's top left, its size, in design pixels (--u), and its tilt.
	x: number;
	y: number;
	w: number;
	h: number;
	rotate: number;
	order: number; // the one stuck down last lies on top
};

export const stickers = $state({
	stuck: {} as Record<string, StuckSticker>,
	/** Stickers peeled off their spot on the page (each is now in `stuck`), by id. */
	peeled: {} as Record<string, true>,
	/** The sticker in someone's hand right now (drawn by the controller, so its spot on the page is hidden). */
	carrying: null as string | null,
	order: 0
});
