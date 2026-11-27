/**
 * Our own SVG file's markup (imported with ?raw), ready for {@html}: put straight into the page so page CSS can animate
 * it, with `className` on its <svg> tag. Decorative: hidden from screen readers. Only for files in this repo.
 */
export const inlineSvg = (raw: string, className: string) =>
	raw.replace('<svg ', `<svg class="${className}" aria-hidden="true" focusable="false" `);
