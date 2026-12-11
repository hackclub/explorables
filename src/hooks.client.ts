import { init as initPlausible } from '@plausible-analytics/tracker';
import type { ClientInit, HandleClientError } from '@sveltejs/kit/hooks';
import { hasUnsent } from '#lib/unsent.ts';

const SITE = 'explorables.hackclub.com';
export const init: ClientInit = () => {
	if (location.hostname !== SITE) return;
	initPlausible({
		domain: SITE,
		outboundLinks: true,
		transformRequest: (payload) => (/^\/admin(\/|$)/.test(new URL(payload.u).pathname) ? null : payload)
	});
};

// a deploy removes chunks a stale page imports, so reload at most once a minute and never over unsent typing
const STALE = /dynamically imported module|Importing a module script failed|Unable to preload/i;
const RELOADED_AT = 'reloaded-for-new-version';

function reloadForNewVersion() {
	if (hasUnsent()) return false;
	try {
		if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT) ?? 0) < 60_000) return false;
		sessionStorage.setItem(RELOADED_AT, String(Date.now()));
	} catch {
		return false; // without sessionStorage a reload could loop
	}
	location.reload();
	return true;
}

addEventListener('vite:preloadError', (event) => {
	if (reloadForNewVersion()) event.preventDefault();
});

export const handleError: HandleClientError = ({ error }) => {
	if (error instanceof Error && STALE.test(error.message)) reloadForNewVersion();
	return { message: 'Internal Error' };
};
