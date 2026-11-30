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

export function runHeadless(url, args) {
	const browser = BROWSERS.find((path) => path && existsSync(path));
	if (!browser) {
		console.error('No Chromium-based browser found: set CHROME to one.');
		process.exit(1);
	}
	// a throwaway profile so it runs beside an open browser
	const profile = mkdtempSync(join(tmpdir(), 'headless-'));
	try {
		execFileSync(
			browser,
			[
				'--headless=new',
				`--user-data-dir=${profile}`,
				'--virtual-time-budget=5000', // time for fonts and images to load
				...args,
				url
			],
			{ stdio: 'inherit' }
		);
	} finally {
		rmSync(profile, { recursive: true, force: true });
	}
}
