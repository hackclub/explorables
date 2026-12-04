import { defineParams } from '@sveltejs/kit/params';

// first segments of pages, so /projects or /prizes isn't read as a referral code
const RESERVED = new Set([
	'stickers',
	'about',
	'dev',
	'join',
	'explore',
	'projects',
	'users',
	'prizes',
	'resources',
	'settings',
	'welcome',
	'uploads'
]);

export const params = defineParams({
	landing: (param) => (param === 'stickers' || param === 'about' ? param : undefined),
	referral: (param) => (/^[a-z0-9-]{1,40}$/i.test(param) && !RESERVED.has(param.toLowerCase()) ? param : undefined),
	// a project's public id (src/lib/server/public-id.ts)
	id: (param) => (/^[2-9a-hjkmnp-z]{8}$/.test(param) ? param : undefined)
});
