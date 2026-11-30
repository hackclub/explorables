import { init as initPlausible } from '@plausible-analytics/tracker';
import type { ClientInit } from '@sveltejs/kit/hooks';

// Runs once, when the app starts in the browser. Plausible counts the first pageview and every client-side
// navigation after it (it watches history), and ignores localhost unless told otherwise. Admin pages are left out.
export const init: ClientInit = () => {
	initPlausible({
		domain: 'explorables.hackclub.com',
		outboundLinks: true,
		transformRequest: (payload) => (/^\/admin(\/|$)/.test(new URL(payload.u).pathname) ? null : payload)
	});
};
