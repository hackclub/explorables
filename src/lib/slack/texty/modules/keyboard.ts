import { isOpEmoji, isOpHorizontalRule, isOpInsert } from '../deltaOps';

/** the members of Slack's Texty class the keyboard module uses */
export interface TextyForKeyboard {
	isEnabled(): boolean;
	getModules(): TextyModuleHooks[];
	insertContentsAtCursor(params: { contents: unknown[] }): unknown;
}

/** optional key hooks other modules expose, asked before the keyboard acts */
export interface TextyModuleHooks {
	onEnter?(
		modifiers: Modifiers,
		params: { range: any; context: any; shouldInsertNewline: ShouldInsertNewline }
	): boolean;
	onEnd?(params: { context: any }): boolean;
	onHome?(params: { context: any }): boolean;
	onTab?(modifiers: Modifiers): boolean;
	onBackspace?(params: { range: any; context: any }): boolean;
	onEscape?(): boolean;
}

export interface Modifiers {
	shiftKey?: boolean;
	altKey?: boolean;
	ctrlKey?: boolean;
	metaKey?: boolean;
}

type ShouldInsertNewline = (modifiers: Modifiers, followsTripleBackticks?: boolean) => boolean | undefined;
type Callback = () => unknown;

export interface SlackKeyboardOptions {
	texty: TextyForKeyboard;
	bindings?: Record<string, any>;
	singleLineInput?: boolean;
	/** returns true when Enter should insert a newline (it sends otherwise) */
	shouldInsertNewline?: ShouldInsertNewline;
	onEnterExternal?: (modifiers: Modifiers) => unknown;
	onBackspaceExternal?: () => unknown;
	onTabExternal?: (params: { modifiers: Modifiers; texty: TextyForKeyboard; context: any }) => unknown;
	onEscapeExternal?: () => unknown;
	inlineEmojiIsEnabled?: () => boolean;
	showLinkForm?: (params: { source: number }) => void;
	onCmdLeftWhenEmpty?: Callback;
	onCmdRightWhenEmpty?: Callback;
	onCmdKWhenSelected?: Callback;
	onCmdZWhenEmpty?: Callback;
	onDownArrowWhenEmpty?: Callback;
	onUpArrow?: Callback;
	onUpArrowCmd?: Callback;
	onUpArrowShift?: Callback;
	onDownArrow?: Callback;
	onDownArrowCmd?: Callback;
	onDownArrowShift?: Callback;
	onRightArrow?: Callback;
	onLeftArrow?: Callback;
	onSelectAll?: Callback;
	onPageUp?: Callback;
	onPageDown?: Callback;
}

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const resultOr = (value: unknown) => (typeof value === 'boolean' ? value : true);

/** applies a block format typed as a shortcut (`- `, `# `) and deletes the shortcut text */
export function convertShortcutToBlockFormat(
	Quill: any,
	quill: any,
	{
		format,
		range,
		replacementLength,
		charToInsert,
		source = 'api'
	}: { format: Record<string, unknown>; range: any; replacementLength: number; charToInsert: string; source?: string }
): void {
	const Delta = Quill.import('delta');
	const [line, offset] = quill.getLine(range.index);
	const lineLength = line.length();
	if (charToInsert) quill.insertText(range.index, charToInsert);
	const delay = quill.history.options.delay;
	quill.history.options.delay = 0;
	const change = new Delta()
		.retain(range.index - offset)
		.delete(replacementLength + charToInsert.length)
		.retain(lineLength - charToInsert.length - offset)
		.retain(1, format);
	quill.updateContents(change, source);
	quill.setSelection(range.index - replacementLength, 0, source);
	quill.history.options.delay = delay;
}

function isSelectionAtEnd(quill: any): boolean {
	const range = quill?.getSelection();
	return !!range && range.index + range.length === quill.getLength() - 1;
}

function scrollsVertically(element: HTMLElement): boolean {
	const overflowY = element.ownerDocument.defaultView?.getComputedStyle(element).overflowY;
	return (
		(overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') &&
		element.scrollHeight > element.clientHeight
	);
}

function getScrollingContainer(quill: any): HTMLElement {
	if (scrollsVertically(quill.scrollingContainer)) return quill.scrollingContainer;
	const container = quill.root.closest('.c-texty_input_unstyled__container');
	return container && scrollsVertically(container) ? container : quill.scrollingContainer;
}

interface EnterParams {
	modifiers?: Modifiers;
	range: any;
	context: any;
	onEnterExternal?: (modifiers: Modifiers) => unknown;
	quill: any;
	texty: TextyForKeyboard;
	singleLineInput?: boolean;
	shouldInsertNewline: ShouldInsertNewline;
	Delta: any;
}

function onEnter({
	modifiers = {},
	range,
	context,
	onEnterExternal,
	quill,
	texty,
	singleLineInput,
	shouldInsertNewline,
	Delta
}: EnterParams): boolean {
	if (
		!texty.isEnabled() ||
		texty
			.getModules()
			.some((module) => !!module.onEnter && module.onEnter(modifiers, { range, context, shouldInsertNewline }))
	) {
		return false;
	}
	if (!((!singleLineInput && shouldInsertNewline(modifiers)) || onEnterExternal?.(modifiers))) return false;
	const format = context.format || {};
	let inlineFormats = Object.keys(format).filter((name) =>
		['bold', 'italic', 'underline', 'strike', 'code'].includes(name)
	);
	if (format.header && context.offset === 0) {
		quill.setSelection(range.index, 'silent');
		quill.insertText(range.index, '\n', 'user');
		quill.setSelection(range.index + 1, 'silent');
		quill.removeFormat(range.index);
		return false;
	}
	if (format.header && context.offset !== 0) {
		setTimeout(() => {
			const selection = quill.getSelection();
			if (selection) quill.removeFormat(selection.index);
		}, 0);
	}
	if (format.slackhorizontalrule) {
		const index = range.index + 1;
		quill.setSelection(index, 0, 'silent');
		quill.insertText(index, '\n', 'user');
		quill.setSelection(index, 0, 'silent');
		return false;
	}
	const exitsBlockOnSecondEmptyLine = (blockFormat: string) => {
		const before = range.index > 1 ? quill.getContents(range.index - 2, 2) : null;
		const op = before?.ops.length === 1 ? before.ops[0] : undefined;
		if (isOpInsert(op) && op.insert === '\n\n' && op.attributes?.[blockFormat]) {
			quill.insertText(range.index, '\n');
			quill.setSelection(range.index + 1, 0);
			quill.removeFormat(range.index + 1, 0);
			quill.deleteText(range.index - 2, 2, 'user');
			return true;
		}
		return false;
	};
	if (context.collapsed && format['code-block'] && (!context.suffix.length || context.suffix.match(/^\s+$/))) {
		if (exitsBlockOnSecondEmptyLine('code-block')) return false;
	}
	if (format['code-block']) {
		setTimeout(() => {
			const previous = quill.getFormat(range.index - 1, 1);
			const current = quill.getFormat(range.index, 1);
			if (!previous?.border || current?.border)
				quill.formatLine(range.index - 1, 1, 'border', previous.border || current.border);
		}, 0);
	}
	if (format.list && !context.prefix.length && !context.suffix.length && context.empty) {
		quill.formatLine(range.index, 1, { list: false, indent: 0 }, 'silent');
		return false;
	}
	if (context.collapsed && format.blockquote && !context.prefix.length && !context.suffix.length) {
		if (exitsBlockOnSecondEmptyLine('blockquote')) return false;
	}
	if (format.code && context.prefix.length && context.suffix.length) {
		inlineFormats = inlineFormats.filter((name) => name !== 'code');
		setTimeout(() => quill.formatText(range.index, range.index + context.suffix.length, { code: false }, 'silent'), 0);
	}
	const lineFormat: Record<string, unknown> = {};
	for (const name of ['code-block', 'blockquote', 'list', 'header'])
		if (name in format) lineFormat[name] = format[name];
	if (format.indent) lineFormat.indent = format.indent;
	if (format.border) lineFormat.border = format.border;
	texty.insertContentsAtCursor({ contents: new Delta().insert('\n', lineFormat).ops });
	for (const name of inlineFormats) quill.format(name, true);
	const container = getScrollingContainer(quill);
	quill.selection.scrollIntoView(container);
	if (container && container.scrollHeight > container.clientHeight && isSelectionAtEnd(quill)) {
		container.scrollTop = Number.MAX_SAFE_INTEGER;
	}
	return false;
}

function onHome({
	quill,
	texty,
	range,
	context,
	shiftKey
}: {
	quill: any;
	texty: TextyForKeyboard;
	range: any;
	context: any;
	shiftKey: boolean;
}): boolean {
	if (!texty.isEnabled() || texty.getModules().some((module) => !!module.onHome && module.onHome({ context })))
		return false;
	if (!isMac()) return true;
	if (shiftKey) quill.setSelection(0, range.index + range.length);
	else quill.setSelection(0, 0);
	return false;
}

function onEnd({
	quill,
	texty,
	range,
	context,
	shiftKey
}: {
	quill: any;
	texty: TextyForKeyboard;
	range: any;
	context: any;
	shiftKey: boolean;
}): boolean {
	if (!texty.isEnabled() || texty.getModules().some((module) => !!module.onEnd && module.onEnd({ context })))
		return false;
	if (!isMac()) return true;
	if (shiftKey) quill.setSelection(range.index, quill.getLength() - range.index);
	else quill.setSelection(quill.getLength(), 0);
	return false;
}

function onTab({
	modifiers = {},
	onTabExternal,
	texty,
	context
}: {
	modifiers?: Modifiers;
	onTabExternal?: SlackKeyboardOptions['onTabExternal'];
	texty: TextyForKeyboard;
	context: any;
}): boolean {
	if (texty.getModules().some((module) => !!module.onTab && module.onTab(modifiers))) return false;
	return !onTabExternal || !!onTabExternal({ modifiers, texty, context });
}

function isVoidEmbedAt(quill: any, index: number): boolean {
	if (index < 0) return false;
	const [op] = quill.getContents(index, 1).ops;
	return isOpHorizontalRule(op);
}

function onSameVisualRow(quill: any, a: number, b: number): boolean {
	const first = quill.getBounds(a);
	const second = quill.getBounds(b);
	return !!first && !!second && Math.abs(first.top - second.top) <= Math.max(first.height, second.height) / 2;
}

function isRtlLine(quill: any, index: number): boolean {
	const [line] = quill.getLine(index);
	const node = line?.domNode;
	const view = quill.root.ownerDocument.defaultView;
	return !!view && node instanceof view.Element && view.getComputedStyle(node).direction === 'rtl';
}

function isTypeaheadOpen(quill: any): boolean {
	return !!quill.getModule('tabcomplete')?.isMenuOpen();
}

function backspaceAfterVoidEmbed(quill: any, range: any): boolean {
	const previous = range.index - 1;
	if (previous < 0 || !isVoidEmbedAt(quill, previous)) return true;
	if (quill.getText(range.index, 1) === '\n' && range.index < quill.getLength() - 1)
		quill.deleteText(range.index, 1, 'user');
	quill.setSelection(previous, 1);
	return false;
}

function navigateUpAcrossVoidEmbed(quill: any, range: any): boolean {
	if (isTypeaheadOpen(quill)) return true;
	if (range.length === 1 && isVoidEmbedAt(quill, range.index)) {
		const previous = range.index - 1;
		if (previous < 0) return true;
		quill.setSelection(previous, isVoidEmbedAt(quill, previous) ? 1 : 0);
		return false;
	}
	if (range.length === 0) {
		const [line, offset] = quill.getLine(range.index);
		if (!line) return true;
		const lineStart = range.index - offset;
		const before = lineStart - 1;
		if (before < 0 || !isVoidEmbedAt(quill, before) || !onSameVisualRow(quill, range.index, lineStart)) return true;
		quill.setSelection(before, 1);
		return false;
	}
	return true;
}

function navigateDownAcrossVoidEmbed(quill: any, range: any): boolean {
	if (isTypeaheadOpen(quill)) return true;
	const onEmbed = range.length === 1 && isVoidEmbedAt(quill, range.index);
	if (range.length !== 0 && !onEmbed) return true;
	const [line, offset] = quill.getLine(range.index);
	if (!line) return true;
	const next = range.index - offset + line.length();
	if (next >= quill.getLength()) return true;
	const nextIsEmbed = isVoidEmbedAt(quill, next);
	if (!((nextIsEmbed || onEmbed) && onSameVisualRow(quill, range.index, next - 1))) return true;
	quill.setSelection(next, nextIsEmbed ? 1 : 0);
	return false;
}

function navigateBackwardAcrossVoidEmbed(quill: any, range: any): boolean {
	if (isTypeaheadOpen(quill)) return true;
	if (range.length === 1 && isVoidEmbedAt(quill, range.index)) {
		const previous = range.index - 1;
		if (previous < 0) return true;
		quill.setSelection(previous, isVoidEmbedAt(quill, previous) ? 1 : 0);
		return false;
	}
	if (range.length === 0) {
		if (isVoidEmbedAt(quill, range.index)) {
			quill.setSelection(range.index, 1);
			return false;
		}
		const previous = range.index - 1;
		if (previous < 0 || !isVoidEmbedAt(quill, previous)) return true;
		quill.setSelection(previous, 1);
		return false;
	}
	return true;
}

function navigateForwardAcrossVoidEmbed(quill: any, range: any): boolean {
	if (isTypeaheadOpen(quill)) return true;
	if (range.length <= 1 && isVoidEmbedAt(quill, range.index)) {
		const next = range.index + 1;
		if (next >= quill.getLength()) return true;
		quill.setSelection(next, isVoidEmbedAt(quill, next) ? 1 : 0);
		return false;
	}
	if (range.length === 0) {
		const [line, offset] = quill.getLine(range.index);
		if (!line) return true;
		const lineEnd = range.index - offset + line.length();
		if (range.index !== lineEnd - 1 || lineEnd >= quill.getLength() || !isVoidEmbedAt(quill, lineEnd)) return true;
		quill.setSelection(lineEnd, 1);
		return false;
	}
	return true;
}

function navigateArrowAcrossVoidEmbed(quill: any, range: any, direction: 'left' | 'right'): boolean {
	return (direction === 'right') !== isRtlLine(quill, range.index)
		? navigateForwardAcrossVoidEmbed(quill, range)
		: navigateBackwardAcrossVoidEmbed(quill, range);
}

function deleteBeforeVoidEmbed(quill: any, range: any): boolean {
	if (isVoidEmbedAt(quill, range.index)) return true;
	const [line, offset] = quill.getLine(range.index);
	if (!line) return true;
	const lineStart = range.index - offset;
	const next = lineStart + line.length();
	if (range.index !== next - 1 || next >= quill.getLength() || !isVoidEmbedAt(quill, next)) return true;
	const lineIsEmpty = offset === 0 && quill.getText(lineStart, 1) === '\n';
	if (lineIsEmpty && lineStart > 0) {
		quill.deleteText(lineStart, 1, 'user');
		quill.setSelection(lineStart, 1);
	} else {
		quill.setSelection(next, 1);
	}
	return false;
}

function deleteOnVoidEmbed(quill: any, range: any): boolean {
	if (range.length > 1 || !isVoidEmbedAt(quill, range.index)) return true;
	quill.deleteText(range.index, 1, 'user');
	quill.setSelection(range.index, isVoidEmbedAt(quill, range.index) ? 1 : 0);
	return false;
}

function syncBorderToMergedLine(quill: any, index: number): void {
	if (!quill.getFormat(index, 0)?.blockquote) quill.formatLine(index, 0, 'border', '1');
}

const embedArrowBindingNames = ['embed left', 'embed left shift', 'embed right', 'embed right shift'];

function deferEmbedArrowBindingsOnRtlLines(quill: any, bindings: Record<string, any>): Record<string, any> {
	const deferred = { ...bindings };
	for (const name of embedArrowBindingNames) {
		const binding = bindings[name];
		if (!binding?.handler) continue;
		const { handler } = binding;
		deferred[name] = {
			...binding,
			handler(this: any, range: any, context: any) {
				return isRtlLine(quill, range.index) || handler.call(this, range, context);
			}
		};
	}
	return deferred;
}

export function getNestedListsBindings(): Record<string, any> {
	return {
		indent: {
			key: 9,
			format: ['indent', 'list'],
			handler(this: any, _range: any, context: any) {
				if (context.collapsed && context.offset !== 0) return true;
				this.quill.format('indent', '+1', 'user');
				return false;
			}
		},
		outdent: {
			key: 9,
			shiftKey: true,
			format: ['indent', 'list'],
			handler(this: any, _range: any, context: any) {
				if (context.collapsed && context.offset !== 0) return true;
				this.quill.format('indent', '-1', 'user');
				return false;
			}
		},
		'outdent backspace': {
			key: 8,
			collapsed: true,
			shiftKey: null,
			metaKey: null,
			ctrlKey: null,
			altKey: null,
			format: ['indent', 'list'],
			offset: 0,
			handler(this: any, _range: any, context: any) {
				if (context.format.indent != null) this.quill.format('indent', '-1', 'user');
				else if (context.format.list != null) this.quill.format('list', false, 'user');
			}
		}
	};
}

function getFormattingBindings(): Record<string, any> {
	const shortcut = (format: string, binding: Record<string, unknown>) => ({
		...binding,
		handler(this: any, range: any) {
			return this.applyFormattingFromShortcut(format, range);
		}
	});
	return {
		bold: shortcut('bold', { key: 'B', shortKey: true }),
		italic: shortcut('italic', { key: 'I', shortKey: true }),
		strike: shortcut('strike', { key: 'x', shiftKey: true, shortKey: true }),
		code: shortcut('code', { key: 'c', shiftKey: true, shortKey: true }),
		'bullet-list': shortcut('bullet-list', { key: 56, shiftKey: true, shortKey: true }),
		'ordered-list': shortcut('ordered-list', { key: 55, shiftKey: true, shortKey: true }),
		blockquote: shortcut('blockquote', { key: 57, shiftKey: true, shortKey: true }),
		'blockquote-alt': shortcut('blockquote', { key: 190, shiftKey: true, shortKey: true }),
		'code-block': shortcut('code-block', { key: 'c', shortKey: true, shiftKey: true, altKey: true })
	};
}

const blockShortcutFormats: Record<string, [string, unknown]> = {
	'bullet-list': ['list', 'bullet'],
	'ordered-list': ['list', 'ordered'],
	'code-block': ['code-block', true],
	blockquote: ['blockquote', true]
};

/** reduced applyFormattingToSelection: inline toggles match, block toggles skip the border merging of quotes, lists and code blocks */
function applyFormattingToSelection(quill: any, format: string, index: number, length: number): void {
	const selection = quill.getSelection();
	if (selection?.length && format in { bold: 1, italic: 1, strike: 1, code: 1, underline: 1 }) {
		const startMention = quill.getFormat(selection.index - 1, 1)?.slackmention;
		const endMention = quill.getFormat(selection.index + selection.length, 1)?.slackmention;
		if (startMention || endMention) return;
	}
	const current = quill.getFormat(index, length);
	const block = blockShortcutFormats[format];
	if (block) {
		const [name, value] = block;
		quill.formatLine(index, length, { [name]: current[name] === value ? false : value }, 'user');
		return;
	}
	const adding = !current[format];
	if (length > 0) {
		if (current['code-block']) return;
		quill.formatText(index, length, { [format]: adding }, 'user');
		return;
	}
	if (!current['code-block']) quill.format(format, adding, 'user');
}

/** factory for Slack's keyboard module (`modules/keyboard`) */
export function getSlackKeyboardModule(Quill: any): any {
	const Keyboard = Quill.import('modules/keyboard');
	const Delta = Quill.import('delta');

	function buildBindings(quill: any, options: SlackKeyboardOptions): Record<string, any> {
		const { texty, singleLineInput, onEnterExternal, onBackspaceExternal, onTabExternal, inlineEmojiIsEnabled } =
			options;
		const shouldInsertNewline: ShouldInsertNewline = options.shouldInsertNewline || (() => undefined);
		const enterHandler = (modifiers: Modifiers) => (range: any, context: any) =>
			onEnter({
				modifiers,
				range,
				context,
				onEnterExternal,
				quill,
				texty,
				singleLineInput,
				shouldInsertNewline,
				Delta
			});
		const shortKey = isMac() ? 'metaKey' : 'ctrlKey';
		return {
			...getNestedListsBindings(),
			underline: {
				key: 'u',
				shortKey: true,
				handler: (range: any) => {
					if (quill.options.formats.indexOf('underline') === -1) return true;
					const keyboard = quill.getModule('keyboard');
					return !keyboard || keyboard.applyFormattingFromShortcut('underline', range);
				}
			},
			home: {
				key: 36,
				handler: (range: any, context: any) => onHome({ texty, quill, range, context, shiftKey: false })
			},
			shiftHome: {
				key: 36,
				shiftKey: true,
				handler: (range: any, context: any) => onHome({ texty, quill, range, context, shiftKey: true })
			},
			end: { key: 35, handler: (range: any, context: any) => onEnd({ texty, quill, range, context, shiftKey: false }) },
			shiftEnd: {
				key: 35,
				shiftKey: true,
				handler: (range: any, context: any) => onEnd({ texty, quill, range, context, shiftKey: true })
			},
			backspace: {
				key: 8,
				handler: (range: any, context: any) => {
					if (
						!texty.isEnabled() ||
						texty.getModules().some((module) => !!module.onBackspace && module.onBackspace({ range, context }))
					) {
						return false;
					}
					return onBackspaceExternal ? resultOr(onBackspaceExternal()) : true;
				}
			},
			enter: { key: 13, context: { empty: false }, handler: enterHandler({}) },
			shiftEnter: { key: 13, shiftKey: true, context: { empty: false }, handler: enterHandler({ shiftKey: true }) },
			metaEnter: { key: 13, shiftKey: false, shortKey: true, handler: enterHandler({ [shortKey]: true }) },
			metaShiftEnter: {
				key: 13,
				shiftKey: true,
				shortKey: true,
				handler: enterHandler({ [shortKey]: true, shiftKey: true })
			},
			optionEnter: { key: 13, altKey: true, handler: enterHandler({ altKey: true }) },
			ctrlEnter: { key: 13, ctrlKey: true, handler: enterHandler({ ctrlKey: true }) },
			tab: { key: 9, handler: (_range: any, context: any) => onTab({ onTabExternal, texty, context }) },
			shiftTab: {
				key: 9,
				shiftKey: true,
				handler: (_range: any, context: any) => onTab({ modifiers: { shiftKey: true }, onTabExternal, texty, context })
			},
			'indent code-block': { key: 9, shiftKey: false, format: { 'code-block': true }, handler: () => true },
			'outdent code-block': { key: 9, shiftKey: true, format: { 'code-block': true }, handler: () => true },
			'code exit': {
				key: 13,
				collapsed: true,
				format: ['code-block'],
				prefix: /\n\n$/,
				suffix: /^\s+$/,
				handler: () => true
			},
			'header enter': { key: 13, collapsed: true, format: ['header'], suffix: /^$/, handler: () => true },
			'list autofill': {
				key: ' ',
				collapsed: true,
				format: { list: false, code: false, 'code-block': false },
				ctrlKey: null,
				shiftKey: null,
				altKey: null,
				prefix: /^\s*?(1(\.|\))|-|\*|•|\[ ?\]|\[x\])$/,
				handler(this: any, range: any, context: any) {
					if (context.prefix?.startsWith('[')) return true;
					const prefixLength = context.prefix.length;
					const offset = this.quill.getLine(range.index)[1];
					if (offset > prefixLength) return true;
					const list = ['-', '*', '•'].includes(context.prefix.trim()) ? 'bullet' : 'ordered';
					const border = this.quill.getFormat()?.blockquote ? '1' : '0';
					convertShortcutToBlockFormat(Quill, this.quill, {
						format: { list, border },
						range,
						replacementLength: prefixLength,
						charToInsert: ' '
					});
					return false;
				}
			},
			'opt/ctrl shift left arrow': {
				key: 37,
				shiftKey: true,
				altKey: isMac(),
				ctrlKey: !isMac(),
				collapsed: true,
				handler(this: any, range: any) {
					if (!inlineEmojiIsEnabled?.() || !range || range.index < 1) return true;
					const op = this.quill.getContents(range.index - 1, 1)?.ops?.[0];
					if (!isOpEmoji(op)) return true;
					this.quill.setSelection(range.index - 1, 1);
					return false;
				}
			},
			'opt/ctrl shift right arrow': {
				key: 39,
				shiftKey: true,
				altKey: isMac(),
				ctrlKey: !isMac(),
				collapsed: true,
				handler(this: any, range: any) {
					if (!inlineEmojiIsEnabled?.()) return true;
					if (!range || range.index >= this.quill.getLength() - 1) return true;
					const op = this.quill.getContents(range.index, 1)?.ops?.[0];
					if (!isOpEmoji(op)) return true;
					this.quill.setSelection(range.index, 1);
					return false;
				}
			},
			'block code down arrow': {
				key: 40,
				shiftKey: false,
				metaKey: false,
				altKey: false,
				ctrlKey: false,
				collapsed: true,
				format: ['code-block'],
				handler(this: any, range: any, context: any) {
					if (!context.suffix.length || context.suffix === '\n') {
						const last = this.quill.getLength() - 1;
						if (context.prefix.length && range.index === last) this.quill.insertText(range.index + 1, '\n', 'user');
					}
					return true;
				}
			},
			'up arrow onto embed': { key: 38, handler: (range: any) => navigateUpAcrossVoidEmbed(quill, range) },
			'down arrow onto embed': { key: 40, handler: (range: any) => navigateDownAcrossVoidEmbed(quill, range) },
			'up arrow out of code block': {
				key: 38,
				format: { 'code-block': true },
				collapsed: true,
				handler(this: any, range: any, context: any) {
					const [line] = this.quill.getLine(range.index - 1);
					if (
						line &&
						!line.prev &&
						line.parent?.statics?.blotName === 'scroll' &&
						context.prefix.length === 0 &&
						range.index === 0
					) {
						setTimeout(() => {
							this.quill.insertText(0, ' \n', { 'code-block': false }, 'silent');
							this.quill.setSelection(0, 0, 'silent');
						}, 0);
					}
					return true;
				}
			},
			'inline code right arrow': {
				key: 39,
				shiftKey: false,
				metaKey: false,
				altKey: false,
				ctrlKey: false,
				collapsed: true,
				format: ['code'],
				handler(this: any, range: any, context: any) {
					if (this.quill.getText(range.index, 1) !== '\n' || !context.prefix.length || context.suffix.length)
						return true;
					this.quill.insertText(range.index, ' ', 'user');
					this.quill.formatText(range.index, 1, 'code', false, 'silent');
					this.quill.setSelection(range.index + 1, 0, 'silent');
					return false;
				}
			},
			// chrome leaves inline code formatting on an emptied line after a word delete
			'HACK: fix word-delete inline code': {
				key: 8,
				metaKey: false,
				shiftKey: false,
				empty: false,
				altKey: isMac(),
				ctrlKey: !isMac(),
				handler(this: any, range: any) {
					if (this.quill.getText(range.index + range.length, 1) !== '\n') return true;
					if (range.length) {
						if (!this.quill.getFormat(range.index + 1).code) return true;
					} else if (!this.quill.getFormat(range.index - 1, 0).code) return true;
					setTimeout(() => {
						const selection = this.quill.getSelection();
						if (selection) {
							this.quill.insertText(selection.index, ' ', 'silent');
							this.quill.deleteText(selection.index, 1, 'silent');
						}
					}, 0);
					return true;
				}
			},
			'delete on empty line to merge with code block': {
				key: 46,
				empty: true,
				handler(this: any, range: any) {
					setTimeout(() => {
						const current = this.quill.getFormat(range.index, 0);
						const previous = this.quill.getFormat(range.index - 1, 0);
						if (!current?.border && previous?.border > 0) syncBorderToMergedLine(this.quill, range.index);
						if (current?.border > 0 && !previous?.border) syncBorderToMergedLine(this.quill, range.index - 1);
					}, 0);
					return true;
				}
			},
			'delete line after code block from within code block': {
				key: 46,
				format: { 'code-block': true },
				handler(this: any, range: any) {
					const atLineEnd = this.quill.getText(range.index, 1) === '\n';
					const format = this.quill.getFormat(range.index, 0);
					if (atLineEnd && format?.['code-block']) {
						this.quill.formatLine(range.index + 1, 0, 'code-block', true);
						if (format?.border) syncBorderToMergedLine(this.quill, range.index + 1);
						setTimeout(() => {
							const current = this.quill.getFormat(range.index, 0);
							const next = this.quill.getFormat(range.index + 1, 0);
							if (!current?.border && next?.border > 0) syncBorderToMergedLine(this.quill, range.index);
							if (current?.border > 0 && !next?.border) syncBorderToMergedLine(this.quill, range.index + 1);
						}, 0);
					}
					return true;
				}
			},
			'delete before void embed': {
				key: 46,
				collapsed: true,
				handler: (range: any) => deleteBeforeVoidEmbed(quill, range)
			},
			'delete on void embed': { key: 46, handler: (range: any) => deleteOnVoidEmbed(quill, range) },
			'backspace merging code blocks from empty line': {
				key: 8,
				empty: true,
				format: { 'code-block': false, blockquote: false },
				handler(this: any, range: any) {
					setTimeout(() => {
						const previous = this.quill.getFormat(range.index - 1, 0);
						const current = this.quill.getFormat(range.index, 0);
						if (!previous?.border && current?.border > 0) syncBorderToMergedLine(this.quill, range.index - 1);
						if (previous?.border > 0 && !current?.border) syncBorderToMergedLine(this.quill, range.index);
					}, 0);
					return true;
				}
			},
			'backspace merging code blocks from within code block': {
				key: 8,
				offset: 0,
				format: { 'code-block': true },
				handler(this: any, range: any) {
					setTimeout(() => {
						const previous = this.quill.getFormat(range.index - 1, 0);
						const beforePrevious = this.quill.getFormat(range.index - 2, 0);
						if (previous?.border && !beforePrevious?.border) syncBorderToMergedLine(this.quill, range.index - 2);
						if (!previous?.border && beforePrevious?.border > 0) syncBorderToMergedLine(this.quill, range.index - 1);
					}, 0);
					return true;
				}
			},
			'sanitize code block border information after undo': {
				key: 'Z',
				shortKey: true,
				format: { 'code-block': true, border: '1' },
				handler(this: any) {
					const selection = this.quill.getSelection();
					setTimeout(() => {
						this.quill.setContents(this.quill.getContents());
						this.quill.setSelection(selection?.index || 0, 0);
					}, 0);
					return true;
				}
			},
			'sanitize quoted list border information after undo': {
				key: 'Z',
				shortKey: true,
				format: { list: true, border: '1' },
				handler(this: any, range: any, context: any) {
					setTimeout(() => {
						if (context?.format?.border) this.quill.formatLine(range.index, range.length, { border: '0' });
					}, 0);
					return true;
				}
			},
			'sanitize quoted blockquote border information after undo': {
				key: 'Z',
				shortKey: true,
				format: { blockquote: true, border: '1' },
				handler(this: any, range: any, context: any) {
					this.quill.formatLine(range.index, range.length, { border: '0' });
					if (context.empty) this.quill.insertText(range.index, '> ');
					else this.quill.insertText(0, '> ');
					this.quill.setSelection(range.index + 2, 0);
					return false;
				}
			},
			'backspace empty code block with border': {
				key: 8,
				collapsed: true,
				empty: true,
				offset: 0,
				format: { 'code-block': true, border: true },
				handler(this: any) {
					this.quill.format('border', '0', 'user');
					return true;
				}
			},
			'backspace empty code block': {
				key: 8,
				collapsed: true,
				empty: true,
				offset: 0,
				format: { 'code-block': true, border: false },
				handler(this: any) {
					this.quill.format('code-block', false, 'user');
					return true;
				}
			},
			'backspace on divider': {
				key: 8,
				collapsed: true,
				format: ['slackhorizontalrule'],
				handler(this: any, range: any) {
					this.quill.deleteText(range.index, 1, 'user');
					this.quill.setSelection(range.index, 0);
					return false;
				}
			},
			'backspace after void embed': {
				key: 8,
				collapsed: true,
				offset: 0,
				handler: (range: any) => backspaceAfterVoidEmbed(quill, range)
			},
			'backspace empty header': {
				key: 8,
				collapsed: true,
				empty: true,
				offset: 0,
				format: ['header'],
				handler(this: any) {
					this.quill.format('header', false, 'user');
					return false;
				}
			},
			'backspace empty blockquote': {
				key: 8,
				collapsed: true,
				empty: true,
				offset: 0,
				format: ['blockquote'],
				handler(this: any, _range: any, context: any) {
					if (context?.format?.border >= 1) this.quill.format('border', '0', 'user');
					else this.quill.format('blockquote', false, 'user');
					return false;
				}
			},
			'backspace non-empty single line blockquote': {
				key: 8,
				collapsed: true,
				empty: false,
				offset: 0,
				format: ['blockquote'],
				handler(this: any, range: any, context: any) {
					const bordered = context?.format?.border >= 1;
					const suffix = context?.suffix;
					const before = this.quill.getFormat(range.index - 1, 0);
					const after = this.quill.getFormat(range.index + suffix.length + 1, 0);
					const quoteContinues = before.blockquote || after.blockquote;
					const atStart = range.index === 0;
					if (bordered && (!quoteContinues || atStart)) this.quill.format('border', '0', 'silent');
					else if (bordered || (quoteContinues && !atStart)) {
						if (suffix && quoteContinues) this.quill.deleteText(range.index - 1, 1);
					} else this.quill.format('blockquote', false, 'silent');
					return false;
				}
			},
			...getFormattingBindings(),
			link: {
				key: 'u',
				shiftKey: true,
				shortKey: true,
				handler(this: any) {
					this.options.showLinkForm?.({ source: 0 });
					return false;
				}
			}
		};
	}

	function buildExternalBindings(quill: any, options: SlackKeyboardOptions): any[] {
		const { texty } = options;
		const bindings: any[] = [
			{
				key: 27,
				handler: (range: any, context: any) => {
					if (texty.getModules().some((module) => !!module.onEscape && module.onEscape())) return false;
					const exitsBlock =
						(context.empty && context.collapsed && context.format.blockquote) ||
						(context.collapsed &&
							context.format['code-block'] &&
							(context.empty || (context.prefix.length && context.prefix.substr(-1) === '\n')));
					if (exitsBlock) {
						quill.removeFormat(range);
						return false;
					}
					return !options.onEscapeExternal || !options.onEscapeExternal();
				}
			}
		];
		const add = (callback: Callback | undefined, binding: Record<string, unknown>, handler: () => unknown) => {
			if (callback) bindings.push({ ...binding, handler });
		};
		const o = options;
		const whenEmpty = (callback?: Callback) => () => {
			if (quill.getLength() === 1) callback?.();
			return true;
		};
		add(o.onUpArrow, { key: 38, format: { 'code-block': false } }, () => o.onUpArrow!());
		add(o.onDownArrow, { key: 40 }, () => o.onDownArrow!());
		add(o.onRightArrow, { key: 39 }, () => resultOr(o.onRightArrow!()));
		add(o.onLeftArrow, { key: 37 }, () => resultOr(o.onLeftArrow!()));
		add(o.onUpArrowCmd, { key: 38, shortKey: true }, () => (o.onUpArrowCmd!(), true));
		add(o.onDownArrowCmd, { key: 40, shortKey: true }, () => (o.onDownArrowCmd!(), true));
		add(o.onUpArrowShift, { key: 38, shiftKey: true }, () => (o.onUpArrowShift!(), true));
		add(o.onDownArrowShift, { key: 40, shiftKey: true }, () => (o.onDownArrowShift!(), true));
		add(o.onDownArrowWhenEmpty, { key: 40 }, whenEmpty(o.onDownArrowWhenEmpty));
		add(o.onCmdLeftWhenEmpty, { key: 37, shortKey: true }, whenEmpty(o.onCmdLeftWhenEmpty));
		add(o.onCmdRightWhenEmpty, { key: 39, shortKey: true }, whenEmpty(o.onCmdRightWhenEmpty));
		add(o.onCmdZWhenEmpty, { key: 'Z', shortKey: true }, () => quill.getLength() !== 1 || !o.onCmdZWhenEmpty!());
		add(o.onCmdKWhenSelected, { key: 'K', shortKey: true }, () => {
			if (quill.getSelection()?.length) o.onCmdKWhenSelected!();
			return true;
		});
		add(o.onSelectAll, { key: 'A', shortKey: true }, () => resultOr(o.onSelectAll!()));
		add(o.onPageUp, { key: 33 }, () => resultOr(o.onPageUp!()));
		add(o.onPageDown, { key: 34 }, () => resultOr(o.onPageDown!()));
		return bindings;
	}

	class SlackKeyboard extends Keyboard {
		declare options: SlackKeyboardOptions;
		declare quill: any;
		declare bindings: Record<number, any[]>;
		onLeftArrow?: Callback;

		constructor(quill: any, userOptions: SlackKeyboardOptions) {
			const options = { bindings: {}, shouldInsertNewline: () => undefined, ...userOptions } as SlackKeyboardOptions;
			options.bindings = deferEmbedArrowBindingsOnRtlLines(quill, {
				...options.bindings,
				...buildBindings(quill, options)
			});
			super(quill, options);
			this.onKeydown = this.onKeydown.bind(this);
			quill.root.addEventListener('keydown', this.onKeydown);
			for (const binding of buildExternalBindings(quill, options)) this.addBinding(binding);
			this.prependArrowBinding(37, (range: any) => navigateArrowAcrossVoidEmbed(quill, range, 'left'));
			this.prependArrowBinding(39, (range: any) => navigateArrowAcrossVoidEmbed(quill, range, 'right'));
			if (userOptions.onLeftArrow) this.onLeftArrow = userOptions.onLeftArrow;
		}

		prependArrowBinding(key: number, handler: (range: any) => boolean): void {
			this.addBinding({ key, handler });
			const bindings = this.bindings[key];
			const added = bindings.pop();
			if (added) bindings.unshift(added);
		}

		applyFormattingFromShortcut(format: string, range: any): boolean {
			applyFormattingToSelection(this.quill, format, range.index, range.length);
			return false;
		}

		onKeydown(event: KeyboardEvent): void {
			if (this.onLeftArrow && event.keyCode === 37 && this.quill.getLength() === 1) this.onLeftArrow();
		}

		unload(): void {
			this.quill.root.removeEventListener('keydown', this.onKeydown);
		}
	}
	return SlackKeyboard;
}
