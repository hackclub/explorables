// Shoots the link preview's picture (static/og-image.png, 1200 by 630) from the site's /og-image page, with a
// Chromium-based browser (Chrome, Chromium, Helium, Brave or Edge; or set CHROME to one's path), headless.
// Start the site first (pnpm dev), then: pnpm og-image [url of the page, default http://localhost:4321/og-image].
// Shoot it again whenever the top of the landing page changes (its copy, layout, logos or stickers).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const url = process.argv[2] ?? 'http://localhost:4321/og-image';
const browser = [
	process.env.CHROME,
	'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
	'/Applications/Chromium.app/Contents/MacOS/Chromium',
	'/Applications/Helium.app/Contents/MacOS/Helium',
	'/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
	'/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
	'/usr/bin/google-chrome',
	'/usr/bin/chromium',
	'/usr/bin/chromium-browser'
].find((path) => path && existsSync(path));
if (!browser) {
	console.error('No Chromium-based browser found: set CHROME to one.');
	process.exit(1);
}

const out = fileURLToPath(new URL('../static/og-image.png', import.meta.url));
const profile = mkdtempSync(join(tmpdir(), 'og-image-')); // (a throwaway profile, so it runs beside an open browser)
try {
	execFileSync(
		browser,
		[
			'--headless=new',
			`--user-data-dir=${profile}`,
			'--hide-scrollbars',
			'--window-size=1200,630',
			'--force-device-scale-factor=1',
			'--virtual-time-budget=5000', // (time for the fonts and pictures)
			`--screenshot=${out}`,
			url
		],
		{ stdio: 'inherit' }
	);
	console.log(`Wrote ${out}`);
} finally {
	rmSync(profile, { recursive: true, force: true });
}
