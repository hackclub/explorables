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
		slackhorizontalrule: 'Divider',
		overflow: 'More options'
	};
	return labels[format] ?? format;
}

export function getDerivedFormatSvgIcon(format: string): string {
	const names: Record<string, string> = {
		blockquote: 'quote',
		'ordered-list': 'numbered-list',
		'bullet-list': 'bulleted-list',
		strike: 'strikethrough',
		h1: 'heading-1',
		h2: 'heading-2',
		h3: 'heading-3',
		slackhorizontalrule: 'divider',
		overflow: 'ellipsis-horizontal-filled'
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

export function shouldInsertNewline({
	altKey,
	ctrlKey,
	metaKey,
	shiftKey
}: {
	altKey?: boolean;
	ctrlKey?: boolean;
	metaKey?: boolean;
	shiftKey?: boolean;
}): boolean {
	const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
	if (metaKey) return false;
	if (ctrlKey) return isMac || !shiftKey;
	return !!shiftKey || !!altKey;
}
