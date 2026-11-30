// A Chromium-based browser to run headless (Chrome, Chromium, Helium, Brave or Edge; or set CHROME to one's path),
// for the scripts that shoot or print the site's own pages (og-image.js, educator-guide.js).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BROWSERS = [
	process.env.CHROME,
	'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
	'/Applications/Chromium.app/Contents/MacOS/Chromium',
	'/Applications/Helium.app/Contents/MacOS/Helium',
	'/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
	'/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
	'/usr/bin/google-chrome',
	'/usr/bin/chromium',
	'/usr/bin/chromium-browser'
];

/** Runs the browser headless on `url` with `args`, in a throwaway profile (so it runs beside an open browser). */
export function runHeadless(url, args) {
	const browser = BROWSERS.find((path) => path && existsSync(path));
	if (!browser) {
		console.error('No Chromium-based browser found: set CHROME to one.');
		process.exit(1);
	}
	const profile = mkdtempSync(join(tmpdir(), 'headless-'));
	try {
		execFileSync(
			browser,
			[
				'--headless=new',
				`--user-data-dir=${profile}`,
				'--virtual-time-budget=5000', // (time for the fonts and pictures)
				...args,
				url
			],
			{ stdio: 'inherit' }
		);
	} finally {
		rmSync(profile, { recursive: true, force: true });
	}
}
