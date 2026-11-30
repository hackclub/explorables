// Prints the Educator Guide's PDF (static/educator-guide.pdf, behind the guide's "Open the PDF" button) from the
// site's /educator-guide page, in a headless browser (browser.js). Start the site first (pnpm dev), then:
// pnpm educator-guide [url of the page, default http://localhost:4321/educator-guide]. Print it again whenever the page
// changes.
import { fileURLToPath } from 'node:url';
import { runHeadless } from './browser.js';

const url = process.argv[2] ?? 'http://localhost:4321/educator-guide';
const out = fileURLToPath(new URL('../static/educator-guide.pdf', import.meta.url));
runHeadless(url, ['--no-pdf-header-footer', '--generate-pdf-document-outline', `--print-to-pdf=${out}`]);
console.log(`Wrote ${out}`);
