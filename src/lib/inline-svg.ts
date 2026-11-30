/** for this repo's svg files only: the markup goes in unescaped */
export const inlineSvg = (raw: string, className: string) =>
	raw.replace('<svg ', `<svg class="${className}" aria-hidden="true" focusable="false" `);
