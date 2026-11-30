import { defineParams } from '@sveltejs/kit/params';

export const params = defineParams({
	// The landing page's optional /stickers: the same page, with the stickers star open.
	stickers: (param) => (param === 'stickers' ? param : undefined)
});
