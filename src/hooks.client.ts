import { init as initPlausible } from '@plausible-analytics/tracker';
import type { ClientInit, HandleClientError } from '@sveltejs/kit/hooks';

// Runs once, when the app starts in the browser. Plausible counts the first pageview and every client-side
// navigation after it (it watches history). Only on the real site (not localhost, previews or the cluster's own
// address, which would count our own testing), and admin pages are left out.
const SITE = 'explorables.hackclub.com';
export const init: ClientInit = () => {
	if (location.hostname !== SITE) return;
	initPlausible({
		domain: SITE,
		outboundLinks: true,
		transformRequest: (payload) => (/^\/admin(\/|$)/.test(new URL(payload.u).pathname) ? null : payload)
	});
};

// Each deploy renames the site's code files. A page loaded just before one, whose next piece of code is then asked of
// the new server, finds it gone: the page would break with "Internal Error". Instead, it reloads once, getting the
// new version. (Once a minute at most, so a file that's really missing can't make it reload forever.)
const STALE = /dynamically imported module|Importing a module script failed|Unable to preload/i;
const RELOADED_AT = 'reloaded-for-new-version';

function reloadForNewVersion() {
	try {
		if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT) ?? 0) < 60_000) return false;
		sessionStorage.setItem(RELOADED_AT, String(Date.now()));
	} catch {
		return false; // (no storage: no way to tell a second try from the first, so don't risk a loop)
	}
	location.reload();
	return true;
}

// (Vite's own signal that a piece of code failed to load.)
addEventListener('vite:preloadError', (event) => {
	if (reloadForNewVersion()) event.preventDefault();
});

export const handleError: HandleClientError = ({ error }) => {
	if (error instanceof Error && STALE.test(error.message)) reloadForNewVersion();
	return { message: 'Internal Error' };
};
