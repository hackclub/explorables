// Shoots the link preview's picture (static/og-image.png, 1200 by 630) from the site's /og-image page, in a headless
// browser (browser.js). Start the site first (pnpm dev), then: pnpm og-image [url of the page, default
// http://localhost:4321/og-image]. Shoot it again whenever the top of the landing page changes (its copy, layout,
// logos or stickers).
import { fileURLToPath } from 'node:url';
import { runHeadless } from './browser.js';

const url = process.argv[2] ?? 'http://localhost:4321/og-image';
const out = fileURLToPath(new URL('../static/og-image.png', import.meta.url));
runHeadless(url, [
	'--hide-scrollbars',
	'--window-size=1200,630',
	'--force-device-scale-factor=1',
	`--screenshot=${out}`
]);
console.log(`Wrote ${out}`);
