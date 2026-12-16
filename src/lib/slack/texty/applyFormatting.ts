import Quill from '../vendor/quill.js';

const Delta = Quill.import('delta');

type Line = any;
type Range = { index: number; length: number };

const lineIsListItem = (line: Line) => line?.statics?.blotName === 'list-item';
const lineIsOrderedListItem = (line: Line) => lineIsListItem(line) && line?.parent?.domNode?.tagName === 'OL';
const lineIsUnorderedListItem = (line: Line) => lineIsListItem(line) && line?.parent?.domNode?.tagName !== 'OL';
const lineIsCodeBlock = (line: Line) => line?.statics?.blotName === 'code-block';
const lineIsQuoted = (line: Line) =>
	line?.statics?.blotName === 'blockquote' ||
	(line?.statics?.blotName === 'list-item' && !!line?.attributes?.attributes?.border) ||
	(line?.statics?.blotName === 'code-block' && !!line?.attributes?.attributes?.border);

type BlockFormat = 'bullet-list' | 'ordered-list' | 'code-block' | 'blockquote';
const blockFormatIdentifiers: Record<BlockFormat, (line: Line) => boolean> = {
	'ordered-list': lineIsOrderedListItem,
	'bullet-list': lineIsUnorderedListItem,
	'code-block': lineIsCodeBlock,
	blockquote: lineIsQuoted
};

function getBlockFormatsOfLine(line: Line): Record<BlockFormat, boolean> {
	return {
		'bullet-list': lineIsUnorderedListItem(line),
		'ordered-list': lineIsOrderedListItem(line),
		'code-block': lineIsCodeBlock(line),
		blockquote: lineIsQuoted(line)
	};
}

function getLinesForRange(quill: any, range: Range): Line[] {
	if (range.length === 0) {
		const [line] = quill.getLine(range.index);
		return line ? [line] : [];
	}
	return quill.getLines(range.index, range.length);
}

function getLineRange(quill: any, line: Line): Range | null {
	const index = quill.getIndex(line);
	const length = line?.cache?.length ?? line?.length?.();
	return typeof index === 'number' && typeof length === 'number' && index >= 0 ? { index, length } : null;
}

function toggleBlockFormatOnLine(quill: any, line: Line, isAdding: boolean, format: BlockFormat) {
	const has = getBlockFormatsOfLine(line);
	const range = getLineRange(quill, line);
	if (!range || has[format] === isAdding) return;
	const { index, length } = range;
	const inList = has['ordered-list'] || has['bullet-list'];
	const existingBorder = quill.getFormat(range)?.border > 0 ? quill.getFormat(range).border : undefined;
	if (format === 'blockquote') {
		if (isAdding) quill.formatLine(index, length, inList || has['code-block'] ? { border: '1' } : { blockquote: true });
		else if (inList || has['code-block']) quill.formatLine(index, length, 'border', '0');
		else {
			quill.formatLine(index, length, 'blockquote', false);
			if (quill.getFormat(range)?.border) quill.formatLine(index, length, 'border', '0');
		}
	} else if (format === 'code-block') {
		if (isAdding) {
			if (has.blockquote && !inList)
				quill.formatLine(index, length, { blockquote: false, border: '1', 'code-block': true });
			else quill.formatLine(index, length, { 'code-block': true, border: existingBorder });
		} else if (has.blockquote) quill.formatLine(index, length, { border: '0', blockquote: true });
		else quill.formatLine(index, length, 'code-block', false);
	} else {
		const list = format === 'ordered-list' ? 'ordered' : 'bullet';
		const otherList = format === 'ordered-list' ? has['bullet-list'] : has['ordered-list'];
		if (isAdding) {
			if (has.blockquote && !otherList && !has['code-block'])
				quill.formatLine(index, length, { blockquote: false, border: '1', list });
			else quill.formatLine(index, length, { list, border: existingBorder });
		} else if (has.blockquote) quill.formatLine(index, length, { border: 0, indent: 0, blockquote: true });
		else quill.formatLine(index, length, 'list', false);
	}
}

/** applies a block format to the selection, toggling per line */
function applyBlockFormatToSelection(quill: any, format: BlockFormat) {
	const selection = quill.getSelection();
	if (!selection) return;
	const lines = getLinesForRange(quill, selection);
	const isAdding = !lines.every(blockFormatIdentifiers[format]);
	for (const line of lines) toggleBlockFormatOnLine(quill, line, isAdding, format);
}

const headerLevels: Record<string, number> = { h1: 1, h2: 2, h3: 3 };

/** applies a toolbar or shortcut format to the selection (headers allow inline formatting) */
export function applyFormattingToSelection(quill: any, format: string, { index, length }: Range) {
	const current: Record<string, unknown> = { ...quill.getFormat(index, length) };
	delete current.indent;
	let isAdding = !current[format];

	if (format === 'paragraph') {
		quill.format('header', null);
		return;
	}
	if (format === 'slackhorizontalrule') {
		const [line, offset] = quill.getLine(index + length);
		const lineStart = index + length - offset;
		const lineLength = line ? line.length() : 1;
		const insertAt = lineLength <= 1 ? lineStart : lineStart + lineLength;
		const delta = new Delta();
		if (insertAt > 0) delta.retain(insertAt);
		delta.insert({ slackhorizontalrule: true });
		if (insertAt >= quill.getLength()) delta.insert('\n');
		quill.updateContents(delta, 'user');
		quill.setSelection(insertAt + 1, 0);
		return;
	}
	if (format in blockFormatIdentifiers) return applyBlockFormatToSelection(quill, format as BlockFormat);
	const level = headerLevels[format];
	if (level) {
		const [currentKey] = Object.keys(current);
		isAdding = currentKey !== 'header' || current.header !== level;
		quill.formatLine(index, length, { header: isAdding && level });
		return;
	}
	if (length > 0) {
		if (quill.getFormat(index, length)['code-block']) return;
		const ops = quill.getContents(index, length).ops as { insert: unknown }[];
		let offset = index;
		for (const op of ops) {
			const opLength = typeof op.insert === 'string' ? op.insert.length : 1;
			if (typeof op.insert === 'string' && !quill.getFormat(offset, opLength)['code-block']) {
				quill.formatText(offset, opLength, { [format]: isAdding }, 'user');
			}
			offset += opLength;
		}
		return;
	}
	if (quill.getFormat(quill.getSelection() ?? undefined)['code-block']) return;
	quill.format(format, isAdding, 'user');
}
