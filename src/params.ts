import { defineParams } from '@sveltejs/kit/params';

export const params = defineParams({
	stickers: (param) => (param === 'stickers' ? param : undefined)
});
