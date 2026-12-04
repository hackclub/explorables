import Quill from '../vendor/quill.js';

const Delta = Quill.import('delta');

/** toolbar button label for a format */
export function getToolbarButtonLabel(format: string): string {
	const labels: Record<string, string> = {
		bold: 'Bold',
		italic: 'Italic',
		underline: 'Underline',
		strike: 'Strikethrough',
		link: 'Link',
		blockquote: 'Blockquote',
		code: 'Code',
		'code-block': 'Code block',
		h1: 'Big heading',
		h2: 'Medium heading',
		h3: 'Small heading',
		'bullet-list': 'Bulleted list',
		'ordered-list': 'Ordered list',
		paragraph: 'Paragraph',
		overflow: 'More options',
		slackhorizontalrule: 'Divider'
	};
	return labels[format] ?? format;
}

/** toolbar button shortcut for a format */
export function getToolbarButtonShortcut(format: string): { modifiers: string[]; mainKey: string } | undefined {
	const cmd = 'CmdOrCtrl';
	const shortcuts: Record<string, { modifiers: string[]; mainKey: string }> = {
		bold: { modifiers: [cmd], mainKey: 'B' },
		italic: { modifiers: [cmd], mainKey: 'I' },
		underline: { modifiers: [cmd], mainKey: 'U' },
		strike: { modifiers: [cmd, 'Shift'], mainKey: 'X' },
		code: { modifiers: [cmd, 'Shift'], mainKey: 'C' },
		link: { modifiers: [cmd, 'Shift'], mainKey: 'U' },
		'bullet-list': { modifiers: [cmd, 'Shift'], mainKey: '8' },
		'ordered-list': { modifiers: [cmd, 'Shift'], mainKey: '7' },
		blockquote: { modifiers: [cmd, 'Shift'], mainKey: '9' },
		'code-block': { modifiers: [cmd, 'OptOrAlt', 'Shift'], mainKey: 'C' }
	};
	return shortcuts[format];
}

/** icon name for a format */
export function getDerivedFormatSvgIcon(format: string): string {
	const names: Record<string, string> = {
		blockquote: 'quote',
		'ordered-list': 'numbered-list',
		'bullet-list': 'bulleted-list',
		strike: 'strikethrough',
		h1: 'heading-1',
		h2: 'heading-2',
		h3: 'heading-3',
		overflow: 'ellipsis-horizontal-filled',
		slackhorizontalrule: 'divider'
	};
	return names[format] ?? format;
}

/** toolbar buttons and menu items for a message input with supportsPortableContent */
export function getButtonsAndFormats() {
	return {
		buttons: [
			['bold', 'italic', 'underline', 'strike', 'menu'],
			['link'],
			['ordered-list', 'bullet-list'],
			['blockquote'],
			['code', 'code-block', 'slackhorizontalrule']
		],
		menuItems: ['paragraph', 'h1', 'h2', 'h3']
	};
}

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
	if (!selection) return { didHandle: false };
	const lines = getLinesForRange(quill, selection);
	const isAdding = !lines.every(blockFormatIdentifiers[format]);
	for (const line of lines) toggleBlockFormatOnLine(quill, line, isAdding, format);
	return { didHandle: true, addedFormatting: isAdding };
}

const lineFormats: Record<string, { key: string; value: unknown }> = {
	h1: { key: 'header', value: 1 },
	h2: { key: 'header', value: 2 },
	h3: { key: 'header', value: 3 },
	paragraph: { key: 'paragraph', value: true }
};

/** applies a toolbar format to the current selection (headers allow inline formatting) */
export function applyFormattingToSelection(quill: any, format: string, { index, length }: Range) {
	const current: Record<string, unknown> = { ...quill.getFormat(index, length) };
	delete current.indent;
	let isAdding = !current[format];

	if (format === 'paragraph') {
		quill.format('header', null);
		return { didHandle: true };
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
		return { didHandle: true };
	}
	if (format in blockFormatIdentifiers) return applyBlockFormatToSelection(quill, format as BlockFormat);
	const lineFormat = lineFormats[format];
	if (lineFormat) {
		const [currentKey] = Object.keys(current);
		isAdding = currentKey !== lineFormat.key || current.header !== lineFormat.value;
		quill.formatLine(index, length, { [lineFormat.key]: isAdding && lineFormat.value });
		return { didHandle: true };
	}
	if (length > 0) {
		if (quill.getFormat(index, length)['code-block']) return { didHandle: false };
		const ops = quill.getContents(index, length).ops as { insert: unknown }[];
		let offset = index;
		for (const op of ops) {
			const opLength = typeof op.insert === 'string' ? op.insert.length : 1;
			if (typeof op.insert === 'string' && !quill.getFormat(offset, opLength)['code-block']) {
				quill.formatText(offset, opLength, { [format]: isAdding }, 'user');
			}
			offset += opLength;
		}
		return { didHandle: true };
	}
	if (quill.getFormat(quill.getSelection() ?? undefined)['code-block']) return { didHandle: false };
	quill.format(format, isAdding, 'user');
	return { didHandle: true };
}

/** selection formats in toolbar terms */
export function getActiveFormats(formats: Record<string, unknown>): string[] {
	return Object.keys(formats).map((key) => {
		if (key === 'header') return `h${formats[key]}`;
		if (key === 'list') return formats[key] === 'ordered' ? 'ordered-list' : 'bullet-list';
		return key;
	});
}

/** whether Enter inserts a newline */
export function shouldInsertNewline({
	altKey,
	ctrlKey,
	metaKey,
	shiftKey,
	isCursorInPreBlock,
	followsTripleBackticks
}: {
	altKey?: boolean;
	ctrlKey?: boolean;
	metaKey?: boolean;
	shiftKey?: boolean;
	isCursorInPreBlock?: boolean;
	followsTripleBackticks?: boolean;
}): boolean {
	const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
	if (metaKey) return false;
	if (ctrlKey) return isMac || !shiftKey;
	void isCursorInPreBlock;
	void followsTripleBackticks;
	return !!shiftKey || !!altKey;
}
