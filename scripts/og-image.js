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
