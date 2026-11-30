import { fileURLToPath } from 'node:url';
import { runHeadless } from './browser.js';

const url = process.argv[2] ?? 'http://localhost:4321/educator-guide';
const out = fileURLToPath(new URL('../static/educator-guide.pdf', import.meta.url));
runHeadless(url, ['--no-pdf-header-footer', '--generate-pdf-document-outline', `--print-to-pdf=${out}`]);
console.log(`Wrote ${out}`);
