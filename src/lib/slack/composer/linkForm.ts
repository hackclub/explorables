import type { Texty } from '../texty/texty';

export type LinkFormState = {
	range: { index: number; length: number };
	initialText: string;
	initialUrl?: string;
	textIsEditable: boolean;
};

/** link dialog state for the current selection */
export function getLinkFormState(texty: Texty): LinkFormState {
	const quill = texty.quill;
	let range = texty.getSelection() ?? { index: quill.getLength() - 1, length: 0 };
	const format = quill.getFormat(range);
	if (range.length === 0 && format.link) {
		let offset = 0;
		for (const op of quill.getContents().ops as { insert: unknown; attributes?: { link?: string } }[]) {
			const length = typeof op.insert === 'string' ? op.insert.length : 1;
			if (op.attributes?.link && range.index >= offset && range.index <= offset + length) {
				range = { index: offset, length };
				break;
			}
			offset += length;
		}
	}
	const text = range.length ? quill.getText(range.index, range.length) : '';
	const hasEmbeds = (quill.getContents(range.index, range.length).ops as { insert: unknown }[]).some(
		(op) => typeof op.insert !== 'string'
	);
	return {
		range,
		initialText: text,
		initialUrl: typeof format.link === 'string' ? format.link : undefined,
		textIsEditable: !text.includes('\n') && !hasEmbeds
	};
}
