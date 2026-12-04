import Quill from '../vendor/quill.js';
import { type DeltaOp, isOpListItem, type OpAttributes } from './deltaOps';
import { stripFormattingFromDelta } from './stripFormattingFromDelta';

const Delta = Quill.import('delta');

/** indent for a pasted list line, relative to the list line it lands in */
export function getRelativeIndent(
	delta: any,
	format: OpAttributes | null | undefined,
	lineFormat: OpAttributes | null | undefined
): number {
	let listItemCount = 0;
	delta?.forEach((op: DeltaOp) => {
		if (isOpListItem(op)) listItemCount += 1;
	});
	const baseIndent = format?.indent || 0;
	const lineIndent = lineFormat?.indent || 0;
	let indent = Math.min(baseIndent + lineIndent, 4);
	if (listItemCount === 2) indent = lineIndent >= baseIndent ? 0 : baseIndent;
	return indent;
}

interface ConvertDeltaToBlockFormatParams {
	delta: any;
	/** block format of the line the delta goes into */
	format: OpAttributes | null | undefined;
	omitFinalBlockFormattingLine?: boolean;
}

/** reformats each line of a delta to sit inside a line with the given block format */
export function convertDeltaToBlockFormat({
	delta,
	format,
	omitFinalBlockFormattingLine = false
}: ConvertDeltaToBlockFormatParams): any {
	let converted = new Delta();
	delta?.eachLine((line: any, lineFormat: OpAttributes) => {
		converted = converted.concat(line);
		if (format?.list && lineFormat?.list) {
			const indent = getRelativeIndent(delta, format, lineFormat);
			converted = converted.concat(new Delta().insert('\n', { ...lineFormat, indent }));
		} else if (format?.blockquote && lineFormat?.list) {
			const indent = getRelativeIndent(delta, format, lineFormat);
			converted = converted.concat(
				new Delta().insert('\n', { blockquote: false, border: 1, list: lineFormat.list, indent })
			);
		} else if (format?.blockquote && lineFormat?.['code-block']) {
			converted = converted.concat(new Delta().insert('\n', { blockquote: false, border: 1, 'code-block': true }));
		} else {
			converted = converted.concat(new Delta().insert('\n', format));
		}
	});
	if (format?.['code-block']) converted = converted.compose(stripFormattingFromDelta(converted));
	let shouldOmitFinalLine = true;
	if (format?.list || format?.blockquote) {
		const lastLine = (converted.length() !== 0 && converted.slice(converted.length() - 1)) || new Delta();
		const lastOp: DeltaOp | undefined = lastLine?.ops[lastLine.ops.length - 1];
		const attributes = lastOp?.attributes;
		const { list, indent, border } = attributes || {};
		const isCodeBlock = attributes?.['code-block'];
		const baseIndent = format?.indent || 0;
		const isQuotedList = list && typeof border === 'number' && border > 0;
		const isQuotedCodeBlock = isCodeBlock && typeof border === 'number' && border > 0;
		shouldOmitFinalLine =
			!(list && typeof indent === 'number' && indent > 0 && indent > baseIndent) && !isQuotedList && !isQuotedCodeBlock;
	}
	if ((omitFinalBlockFormattingLine && shouldOmitFinalLine) || !format) {
		converted = converted.slice(0, converted.length() - 1);
	}
	return converted;
}
