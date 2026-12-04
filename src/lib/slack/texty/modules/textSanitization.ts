import { isOpMention, isOpStringInsert } from '../deltaOps';

const LINE_SEPARATORS = new RegExp(`(${String.fromCharCode(0x2028)}|${String.fromCharCode(0x2029)})`, 'g');
const EDGE_ZERO_WIDTH = new RegExp(
	`^[${String.fromCharCode(0x200b, 0xfeff)}]+|[${String.fromCharCode(0x200b, 0xfeff)}]+$`,
	'gm'
);
const SOFT_HYPHEN = new RegExp(String.fromCharCode(0xad), 'g');
const NBSP = new RegExp(String.fromCharCode(0xa0), 'g');
const NEWLINE_RUN = /( ?)\n+/g;
const TEXT_ARROW = new RegExp(`${String.fromCharCode(8596)}${String.fromCharCode(65038)}`, 'g');

export function sanitizeOpInsertString(text: string): string {
	return text.replace(LINE_SEPARATORS, '\n').replace(EDGE_ZERO_WIDTH, '').replace(SOFT_HYPHEN, '').replace(NBSP, ' ');
}

export interface TextSanitizationOptions {
	shouldStripTextPresentationSelectors?: () => boolean;
	stripNewlines?: boolean;
}

/** normalizes separators, zero-width and nbsp characters, and flattens newlines in single-line inputs */
export function getTextSanitizationModule(Quill: any) {
	const Module = Quill.import('core/module');
	const Delta = Quill.import('delta');
	class TextSanitization extends Module {
		declare options: TextSanitizationOptions;
		buildTextChangeDelta(contents: any, { formattingOnly = false }: { formattingOnly?: boolean } = {}) {
			if (formattingOnly) return;
			const stripSelectors = !!this.options.shouldStripTextPresentationSelectors?.();
			const ops = contents.map((op: any, index: number) => {
				if (!isOpStringInsert(op)) return op;
				let text = sanitizeOpInsertString(op.insert);
				if (stripSelectors && !isOpMention(op)) text = text.replace(TEXT_ARROW, String.fromCharCode(8596));
				if (this.options.stripNewlines && text.includes('\n')) {
					const isLastOp = index === contents.ops.length - 1;
					text = text.replace(NEWLINE_RUN, (match: string, space: string, offset: number, whole: string) =>
						isLastOp && offset + match.length === whole.length ? `${space}\n` : ' '
					);
				}
				return text !== op.insert ? { ...op, insert: text } : op;
			});
			return contents.diff(new Delta(ops));
		}
	}
	return TextSanitization;
}
