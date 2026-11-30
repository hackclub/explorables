import { defineParams } from '@sveltejs/kit/params';

export const params = defineParams({
	stickers: (param) => (param === 'stickers' ? param : undefined),
	// because /stickers is optional, it needs to be excluded from the referral code or the referral code will win
	referral: (param) => (/^[a-z0-9-]{1,40}$/i.test(param) && param.toLowerCase() !== 'stickers' ? param : undefined)
});
