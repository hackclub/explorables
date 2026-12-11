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
