import QuillDefault from '../vendor/quill.js';
import { type DeltaOp, getOpAtIndex, isOpEmbed, isOpLink, isOpListItem, isOpMention } from './deltaOps';
import { type CustomEmojiUrlResolver, setCustomEmojiUrlResolver } from './formats/slackEmoji';
import { initTextyQuill } from './initQuill';
import { stripFormattingFromDelta } from './stripFormattingFromDelta';

type ModuleOptions = Record<string, any>;
type Range = { index: number; length: number };
type Source = 'user' | 'api' | 'silent';

export interface TextyContents {
	contents: DeltaOp[];
}

export interface TextyOptions {
	id?: string;
	className?: string;
	/** set as innerHTML, so escape it */
	placeholder?: string;
	singleLineInput?: boolean;
	showTextyTooltips?: boolean;
	/** turns on headers and horizontal rules */
	supportsPortableContent?: boolean;
	/** rich formatting; off means the legacy markup mode */
	useWysiwyg?: boolean;
	/** limits indent to 1..depth-1 */
	nestedListDepth?: number;
	scrollingContainerSelector?: string;
	modules?: {
		clipboard?: ModuleOptions | boolean;
		keyboard?: ModuleOptions;
		tabcomplete?: ModuleOptions | boolean;
		slackmention?: ModuleOptions | boolean;
		slackhorizontalrule?: ModuleOptions | boolean;
		/** turns pasted urls into slugs; needs the slackslug module registered */
		slackslug?: ModuleOptions;
		textsanitization?: ModuleOptions;
		cleanembedsincode?: ModuleOptions | boolean;
		cleanemptyinput?: ModuleOptions | boolean;
	};
	getCustomEmojiUrl?: CustomEmojiUrlResolver;
	onEnter?: (event: unknown) => unknown;
	onBackspace?: () => unknown;
	onEscape?: () => unknown;
	onTab?: (event: unknown) => unknown;
	onTextChange?: (source: Source, becameNonEmpty: boolean, isInComposition: boolean) => void;
	onSelectionChange?: (range: Range | null) => void;
	onCompositionEnd?: () => void;
	onResize?: () => void;
	onFocus?: (event?: FocusEvent) => void;
	onBlur?: (event?: FocusEvent) => void;
	onLinkClick?: (target: HTMLElement, link: string, contents: any, range: Range) => void;
	showLinkForm?: () => void;
	allowsCompleteOnEmptyStateFocus?: () => boolean | undefined;
	isJumbomojiEnabled?: boolean | (() => boolean);
	inlineEmojiIsEnabled?: () => boolean;
	convertEmoticonsIsEnabled?: () => boolean;
	replaceNativeEmoji?: boolean;
	/** which `:name:` the emoji module converts (default: standard emoji only) */
	isEmojiName?: (name: string) => boolean;
	getUserHighlightWords?: () => unknown;
	forceAutoslugginEnabled?: boolean;
	broadcastKeywords?: { id: string; name: string }[];
	isAutocompleteOpen?: () => boolean;
	promiseToSearchMembers?: (...args: any[]) => Promise<unknown>;
	promiseToSearchEmoji?: (...args: any[]) => Promise<unknown>;
	onMentionReplace?: (...args: any[]) => unknown;
	role?: string;
	tabIndex?: string | number;
	ariaLabel?: string;
	ariaLabelledBy?: string;
	ariaDescribedBy?: string;
	ariaRequired?: boolean;
	ariaControls?: string;
	ariaExpanded?: boolean;
	ariaAutocomplete?: string;
	ariaActiveDescendant?: string;
}

const BLOCK_FORMATS = ['code-block', 'blockquote', 'list', 'indent', 'border', 'header'];
const BLOCK_EMBED_FORMATS = ['slackhorizontalrule'];
const noop = () => {};
const omitFalsy = (modules: Record<string, unknown>) =>
	Object.fromEntries(Object.entries(modules).filter(([, value]) => value));

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
const isMacSafari = /Macintosh/i.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua);

function addAttributes(element: Element | null, attributes: Record<string, unknown>) {
	if (!element) return;
	for (const [name, value] of Object.entries(attributes)) {
		if (value !== undefined && value !== null) element.setAttribute(name, String(value));
	}
}

function hideElFromScreenReaders(element: Element | null) {
	addAttributes(element, { 'aria-hidden': true, tabindex: -1 });
}

function debounce<T extends (...args: any[]) => void>(fn: T, wait: number): T {
	let timer: ReturnType<typeof setTimeout> | undefined;
	return ((...args: any[]) => {
		clearTimeout(timer);
		timer = setTimeout(() => fn(...args), wait);
	}) as T;
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

function buildAutoSlugOptions(texty: Texty, options: TextyOptions) {
	return (
		(!!options.forceAutoslugginEnabled || !options.singleLineInput) &&
		!!options.modules?.tabcomplete && {
			broadcastKeywords: options.broadcastKeywords,
			isAutocompleteOpen: options.isAutocompleteOpen,
			getUserHighlightWords: options.getUserHighlightWords,
			promiseToSearchMembers: options.promiseToSearchMembers,
			promiseToSearchEmoji: options.promiseToSearchEmoji,
			onMentionReplace: options.onMentionReplace || noop,
			useWysiwyg: texty.useWysiwyg,
			inlineEmojiIsEnabled: options.inlineEmojiIsEnabled
		}
	);
}

function getRelativeIndent(delta: any, format: any, lineFormat: any): number {
	let listItems = 0;
	delta?.forEach((op: DeltaOp) => {
		if (isOpListItem(op)) listItems += 1;
	});
	const formatIndent = format?.indent || 0;
	const lineIndent = lineFormat?.indent || 0;
	const indent = Math.min(formatIndent + lineIndent, 4);
	return listItems === 2 ? (lineIndent >= formatIndent ? 0 : formatIndent) : indent;
}

/** reformats pasted or inserted lines to the block format at the cursor */
export function convertDeltaToBlockFormat({
	delta,
	format,
	omitFinalBlockFormattingLine = false
}: {
	delta: any;
	format: any;
	omitFinalBlockFormattingLine?: boolean;
}) {
	const Delta = QuillDefault.import('delta');
	let result = new Delta();
	delta?.eachLine((line: any, lineFormat: any) => {
		result = result.concat(line);
		if (format?.list && lineFormat?.list) {
			result = result.concat(
				new Delta().insert('\n', { ...lineFormat, indent: getRelativeIndent(delta, format, lineFormat) })
			);
		} else if (format?.blockquote && lineFormat?.list) {
			const indent = getRelativeIndent(delta, format, lineFormat);
			result = result.concat(new Delta().insert('\n', { blockquote: false, border: 1, list: lineFormat.list, indent }));
		} else if (format?.blockquote && lineFormat?.['code-block']) {
			result = result.concat(new Delta().insert('\n', { blockquote: false, border: 1, 'code-block': true }));
		} else {
			result = result.concat(new Delta().insert('\n', format));
		}
	});
	if (format?.['code-block']) result = result.compose(stripFormattingFromDelta(result));
	let dropFinalLine = true;
	if (format?.list || format?.blockquote) {
		const tail = result.length() !== 0 ? result.slice(result.length() - 1) : new Delta();
		const attributes = tail.ops[tail.ops.length - 1]?.attributes;
		const { list, indent, border } = attributes || {};
		const nestedList = list && typeof indent === 'number' && indent > 0 && indent > (format?.indent || 0);
		const borderedList = list && typeof border === 'number' && border > 0;
		const borderedCode = attributes?.['code-block'] && typeof border === 'number' && border > 0;
		dropFinalLine = !nestedList && !borderedList && !borderedCode;
	}
	if ((omitFinalBlockFormattingLine && dropFinalLine) || !format) result = result.slice(0, result.length() - 1);
	return result;
}

function stripBlockEmbedFormats(delta: any) {
	const has = (attributes: any) => !!attributes && BLOCK_EMBED_FORMATS.some((name) => name in attributes);
	if (!delta.ops.some((op: DeltaOp) => has(op.attributes))) return delta;
	const Delta = QuillDefault.import('delta');
	const result = new Delta();
	for (const op of delta.ops) {
		if (!has(op.attributes)) {
			result.push(op);
			continue;
		}
		const rest = Object.fromEntries(
			Object.entries(op.attributes).filter(([name]) => !BLOCK_EMBED_FORMATS.includes(name))
		);
		result.insert(op.insert, Object.keys(rest).length ? rest : undefined);
	}
	return result;
}

// the slack fork records root listeners so unload can drop them and let the editor be collected
function destroyQuill(quill: any) {
	const { root, scroll } = quill;
	for (const [type, listener, options] of quill.rootListeners?.splice(0) ?? [])
		root.removeEventListener(type, listener, options);
	Reflect.deleteProperty(root, 'addEventListener');
	scroll?.observer?.disconnect();
	const walker = root.ownerDocument.createTreeWalker(root);
	for (let node = walker.currentNode; node; node = walker.nextNode()) {
		const blotRef = Reflect.get(node, '__blot');
		if (typeof blotRef === 'object' && blotRef) Reflect.deleteProperty(blotRef, 'blot');
	}
	Reflect.deleteProperty(quill.container, '__quill');
	if (scroll) {
		const detached = root.ownerDocument.createElement(root.tagName);
		detached.append(...root.childNodes);
		Reflect.set(detached, '__blot', Reflect.get(root, '__blot'));
		Reflect.deleteProperty(root, '__blot');
		scroll.domNode = detached;
	}
	quill.container.querySelector(':scope > .ql-clipboard')?.remove();
	root.remove();
}

/** slack's composer editor ("Texty"): a Quill instance with slack's formats, modules and option plumbing */
export class Texty {
	isInComposition = false;
	lastSelection: Range = { index: 0, length: 0 };
	Quill: any;
	quill: any;
	Parchment: any;
	element: HTMLElement;
	placeholder: HTMLElement | null = null;
	nextTextChangeCallbackSource: Source | null = null;
	useWysiwyg: boolean;
	options: TextyOptions;

	/** `initQuill` registers formats and modules and returns Quill; defaults to the core-only `initTextyQuill(Quill)` */
	constructor(
		element: HTMLElement,
		options: TextyOptions = {},
		initQuill: () => any = () => initTextyQuill(QuillDefault)
	) {
		if (!element || element.tagName !== 'DIV') throw Error('Texty: param "element" must be <div> element');
		this.options = Object.fromEntries(
			Object.entries(options).filter(([, value]) => value !== undefined)
		) as TextyOptions;
		const opts = this.options;
		this.Quill = initQuill();
		this.Parchment = this.Quill.import('parchment');
		this.onInputClick = this.onInputClick.bind(this);
		this.onRootFocus = this.onRootFocus.bind(this);
		this.onRootBlur = this.onRootBlur.bind(this);
		this.onResize = debounce(this.onResize.bind(this), 50);
		this.onCompositionStart = this.onCompositionStart.bind(this);
		this.onCompositionEnd = this.onCompositionEnd.bind(this);
		this.onBeforeInput = this.onBeforeInput.bind(this);
		this.element = element;
		this.useWysiwyg = !!opts.useWysiwyg;
		if (opts.singleLineInput) element.classList.add('texty_single_line_input');
		if (!opts.showTextyTooltips) element.classList.add('texty_hide_tooltips');
		if (opts.supportsPortableContent) element.classList.add('c-texty_input--supports_opaque_blocks');
		for (const name of opts.className?.split(' ') ?? []) if (name) element.classList.add(name);

		const formats = ['slackemoji', 'unlink'];
		if (opts.modules?.slackmention) formats.push('slackmention');
		if (opts.modules?.slackslug) formats.push('slackslug');
		if (opts.modules?.slackhorizontalrule) formats.push('slackhorizontalrule');
		if (opts.supportsPortableContent) {
			if (!formats.includes('slackhorizontalrule')) formats.push('slackhorizontalrule');
			formats.push('header');
		}
		if (this.useWysiwyg) {
			formats.push(
				'bold',
				'italic',
				'underline',
				'strike',
				'link',
				'code',
				'list',
				'code-block',
				'blockquote',
				'border',
				'indent'
			);
			if (opts.nestedListDepth) {
				this.Quill.import('formats/indent').whitelist = Array.from(
					{ length: Math.max(opts.nestedListDepth - 1, 0) },
					(_, i) => i + 1
				);
			}
		}
		this.quill = new this.Quill(element, {
			formats,
			scrollingContainer: opts.scrollingContainerSelector,
			// quill tries to load every key, even disabled ones
			modules: omitFalsy({
				clipboard: opts.modules?.clipboard
					? {
							onPasted: this.setLastSelection.bind(this),
							getUserHighlightWords: opts.getUserHighlightWords,
							useWysiwyg: this.useWysiwyg,
							texty: this,
							...(typeof opts.modules.clipboard === 'object' ? opts.modules.clipboard : {})
						}
					: {},
				keyboard: {
					...opts.modules?.keyboard,
					onEnterExternal: opts.onEnter,
					onBackspaceExternal: opts.onBackspace,
					onEscapeExternal: opts.onEscape,
					onTabExternal: opts.onTab,
					texty: this,
					singleLineInput: opts.singleLineInput,
					inlineEmojiIsEnabled: opts.inlineEmojiIsEnabled,
					useWysiwyg: this.useWysiwyg,
					showLinkForm: opts.showLinkForm,
					supportsPortableContent: opts.supportsPortableContent
				},
				tabcomplete: !!opts.modules?.tabcomplete && {
					tooltipIsShowing: noop,
					tooltipShow: noop,
					tooltipHide: noop,
					useWysiwyg: this.useWysiwyg,
					...(typeof opts.modules.tabcomplete === 'object' ? opts.modules.tabcomplete : {})
				},
				slackmention: !!opts.modules?.slackmention && {},
				slackemoji: {
					isJumbomojiEnabled: opts.isJumbomojiEnabled,
					inlineEmojiIsEnabled: opts.inlineEmojiIsEnabled,
					convertEmoticonsIsEnabled: opts.convertEmoticonsIsEnabled,
					replaceNativeEmoji: opts.replaceNativeEmoji,
					...(opts.isEmojiName && { isEmojiName: opts.isEmojiName }),
					updateJumbomojiClass: (emojiOnly: boolean) => this.element.classList.toggle('texty_emoji_only', !!emojiOnly),
					safeToReplaceEmoji: () => {
						const tabcomplete = this.quill.getModule('tabcomplete');
						return !tabcomplete || !tabcomplete.isShowing();
					},
					useWysiwyg: this.useWysiwyg
				},
				slacklink: this.useWysiwyg ? { linkifyOnSpace: true, isGoLinksEnabled: false } : null,
				slackmarkdown: this.useWysiwyg
					? {
							convertHeaders: formats.includes('header'),
							maxHeaderLevel: 3,
							convertHorizontalRule: formats.includes('slackhorizontalrule'),
							supportsPortableContent: opts.supportsPortableContent
						}
					: null,
				slackhorizontalrule: opts.modules?.slackhorizontalrule,
				slackslug: opts.modules?.slackslug,
				textchangequeue: {
					useWysiwyg: this.useWysiwyg,
					getTextChangeModules: () => this.getTextChangeModules()
				},
				textsanitization: { ...opts.modules?.textsanitization, stripNewlines: opts.singleLineInput },
				autoslug: buildAutoSlugOptions(this, opts),
				cleanembedsincode: opts.modules?.cleanembedsincode,
				cleanemptyinput: opts.modules?.cleanemptyinput
			})
		});
		const quill = this.quill;
		setCustomEmojiUrlResolver(quill.root, opts.getCustomEmojiUrl);
		element.addEventListener('click', this.onInputClick);
		quill.root.addEventListener('focus', this.onRootFocus);
		quill.root.addEventListener('blur', this.onRootBlur);
		quill.root.addEventListener('compositionstart', this.onCompositionStart);
		quill.root.addEventListener('compositionend', this.onCompositionEnd);
		quill.root.addEventListener('beforeinput', this.onBeforeInput);
		quill.on('selection-change', (range: Range | null) => {
			if (range) this.setLastSelection(range);
			this.hasFocus() ? this.onFocus() : this.onBlur();
			opts.onSelectionChange?.(range);
		});
		if (this.useWysiwyg) window.addEventListener('resize', this.onResize);
		quill.on('text-change', (_delta: any, oldContents: any, source: Source) => {
			this.setLastSelection();
			const becameNonEmpty = quill.getLength() > 1 && oldContents.length() <= 1;
			if (becameNonEmpty) this.enforceEmptyStateConsistency();
			if (opts.onTextChange) {
				const callbackSource = this.nextTextChangeCallbackSource || source;
				this.nextTextChangeCallbackSource = null;
				opts.onTextChange(callbackSource, becameNonEmpty, this.isInComposition);
			}
		});
		const isCombobox = opts.role === 'combobox';
		const rootAttributes: Record<string, unknown> = {
			id: opts.id,
			dir: 'auto',
			role: opts.role || 'textbox',
			tabindex: opts.tabIndex,
			'data-qa': 'texty_input',
			'aria-label': opts.ariaLabel,
			'aria-labelledby': opts.ariaLabelledBy,
			'aria-describedby': opts.ariaDescribedBy,
			'aria-required': opts.ariaRequired ? 'true' : undefined,
			'aria-multiline': !opts.singleLineInput,
			'aria-autocomplete': opts.ariaAutocomplete,
			'aria-activedescendant': opts.ariaActiveDescendant || undefined
		};
		if (isMacSafari || isCombobox) rootAttributes[isMacSafari ? 'aria-owns' : 'aria-controls'] = opts.ariaControls;
		if (isCombobox) rootAttributes['aria-expanded'] = opts.ariaExpanded;
		addAttributes(quill.root, rootAttributes);
		this.setPlaceholder(opts.placeholder);
		hideElFromScreenReaders(quill.clipboard.container);
	}

	/** modules run by textchangequeue, in slack's order */
	getTextChangeModules() {
		const quill = this.quill;
		if (!quill) return [];
		const enabled = quill.options.modules;
		const names = [
			enabled.textsanitization && 'textsanitization',
			this.useWysiwyg && 'slacklink',
			enabled.slackmention && 'slackmention',
			buildAutoSlugOptions(this, this.options) && 'autoslug',
			enabled.slackemoji && 'slackemoji',
			this.useWysiwyg && 'slackmarkdown',
			enabled.cleanembedsincode && 'cleanembedsincode',
			enabled.cleanemptyinput && 'cleanemptyinput'
		];
		return names.filter((name): name is string => !!name).map((name) => quill.getModule(name));
	}

	unload() {
		for (const module of this.getModules()) module.unload?.();
		setCustomEmojiUrlResolver(this.quill.root, undefined);
		this.element.removeEventListener('click', this.onInputClick);
		this.quill.root.removeEventListener('focus', this.onRootFocus);
		this.quill.root.removeEventListener('blur', this.onRootBlur);
		this.quill.root.removeEventListener('compositionstart', this.onCompositionStart);
		this.quill.root.removeEventListener('compositionend', this.onCompositionEnd);
		this.quill.root.removeEventListener('beforeinput', this.onBeforeInput);
		window.removeEventListener('resize', this.onResize);
		destroyQuill(this.quill);
	}

	onCompositionStart() {
		this.isInComposition = true;
	}

	onCompositionEnd() {
		this.isInComposition = false;
		this.options.onCompositionEnd?.();
	}

	onResize() {
		this.options.onResize?.();
	}

	/** typing over a selection that contains a mention replaces it as plain text */
	onBeforeInput(event: InputEvent) {
		if (this.lastSelection.length === 0 || event.isComposing) return;
		if (event.inputType !== 'insertText' && event.inputType !== 'insertReplacementText') return;
		if (typeof event.data !== 'string' || event.data.length === 0) return;
		const range = this.quill.getSelection();
		if (!range || range.length === 0) return;
		const ops: DeltaOp[] = this.quill.getContents(range.index, range.length).ops;
		if (!ops.some((op) => isOpMention(op))) return;
		event.preventDefault();
		event.stopPropagation();
		this.quill.deleteText(range.index, range.length, 'user');
		this.quill.insertText(range.index, event.data, 'user');
		this.quill.setSelection(range.index + event.data.length, 0, 'silent');
	}

	onInputClick(event: MouseEvent) {
		if (!this.isEnabled()) return;
		this.maybeHandleLinkClick(event);
		if (!this.quill.hasFocus()) this.quill.focus({ preventScroll: true });
	}

	onRootFocus(event: FocusEvent) {
		this.onFocus(event);
	}

	onRootBlur(event: FocusEvent) {
		if (this.quill.hasFocus()) return;
		this.quill.getModule('tabcomplete')?.hideAndReset();
		this.onBlur(event);
	}

	onFocus(event?: FocusEvent) {
		if (!this.element.classList.contains('focus')) {
			this.element.classList.add('focus');
			this.options.onFocus?.(event);
		}
		if (this.options.allowsCompleteOnEmptyStateFocus?.() && this.isEmpty() && this.quill.getSelection()) {
			this.quill.getModule('tabcomplete')?.maybeCompleteAtCursor('user');
		}
	}

	onBlur(event?: FocusEvent) {
		if (!this.element.classList.contains('focus')) return;
		this.element.classList.remove('focus');
		this.options.onBlur?.(event);
	}

	maybeHandleLinkClick(event: MouseEvent) {
		if (!this.options.onLinkClick) return;
		const target = event.target as HTMLElement;
		const anchor = target.closest('a');
		if (!anchor || !this.quill.root.contains(anchor)) return;
		const rect = anchor.getBoundingClientRect();
		// clicks at a link's edges place the caret instead
		if (rect.width >= 20 && (event.x - rect.left < 5 || rect.right - event.x < 5)) return;
		const index = this.Parchment.find(target).offset(this.quill.scroll);
		const clicked = this.quill.getContents(index, 1);
		if (clicked.ops.length === 1 && isOpEmbed(clicked.ops[0])) return;
		const range = this.coverLink(index + 1);
		const format = this.quill.getFormat(range);
		this.options.onLinkClick(target, format.link, this.quill.getContents(range.index, range.length), range);
	}

	private coverLink(index: number): Range {
		const ops: DeltaOp[] = this.quill.getContents().ops;
		const range = { index, length: 0 };
		let { op, opIndex } = getOpAtIndex({ ops }, index);
		if (!isOpLink(op) && index > 0 && this.quill.getFormat(index, 0).link)
			({ op, opIndex } = getOpAtIndex({ ops }, index - 1));
		if (isOpLink(op)) range.index = opIndex;
		const end = getOpAtIndex({ ops }, index);
		if (isOpLink(end.op)) range.length = end.opIndex + end.opLength - range.index;
		else if (isOpLink(op)) range.length = index - range.index;
		return range;
	}

	enable() {
		this.quill.enable();
		this.element.querySelector('.ql-editor')?.setAttribute('tabindex', '0');
	}

	disable() {
		this.quill.disable();
		this.blur();
		this.element.querySelector('.ql-editor')?.setAttribute('tabindex', '-1');
	}

	isEnabled(): boolean {
		return this.quill.isEnabled();
	}

	focus() {
		if (this.isEnabled()) this.quill.focus({ preventScroll: true });
	}

	blur() {
		this.quill.blur();
	}

	hasFocus(): boolean {
		return !!this.quill && this.quill.hasFocus();
	}

	getContents(): TextyContents {
		if (!this.quill) return { contents: [] };
		return { contents: this.quill.getContents().ops };
	}

	getDelta(): any {
		return this.quill?.getContents() || new (this.Quill.import('delta'))();
	}

	setContents(contents: TextyContents | null | undefined, { source = 'api' }: { source?: Source } = {}) {
		const Delta = this.Quill.import('delta');
		this.nextTextChangeCallbackSource = source;
		this.quill.setContents(new Delta(contents?.contents), source);
		if (this.hasFocus()) this.quill.setSelection(this.quill.getLength(), 0);
		this.quill.getModule('autoslug')?.clearSearchCache?.();
	}

	maybeTriggerMentionAutocomplete() {
		this.quill.focus({ preventScroll: true });
		const range = this.quill.getSelection();
		if (!range) return;
		const lengthBefore = this.quill.getLength() - 1;
		if (
			range.index < lengthBefore &&
			this.quill.getFormat(range.index - 1, 1).slackmention &&
			this.quill.getFormat(range.index, 1).slackmention
		)
			return;
		const formats = this.getFormats() || {};
		const previousChar = this.quill.getText(range.index - 1, 1);
		let trigger = '@';
		let start = range.index;
		if (previousChar === '@') start -= 1;
		else if (previousChar && previousChar !== ' ') trigger = ` ${trigger}`;
		const change = new (this.Quill.import('delta'))()
			.retain(start)
			.delete(range.index - start)
			.delete(range.length)
			.insert(trigger, formats);
		this.quill.updateContents(change, 'user');
		this.quill.setSelection(range.index + (this.quill.getLength() - 1 - lengthBefore), 0, 'user');
		this.quill.getModule('tabcomplete')?.maybeCompleteAtCursor('user');
	}

	getText(): string {
		return this.quill.getText().replace(/\n$/, '');
	}

	setText(text: string) {
		if (!text) return this.clear();
		this.nextTextChangeCallbackSource = 'api';
		this.quill.setText(text);
		if (this.hasFocus()) this.quill.setSelection(this.quill.getLength(), 0);
	}

	insertText(index: number, text: string, setSelectionWhenBlurred = true) {
		if (typeof index !== 'number') return;
		const at = clamp(index, 0, this.quill.getLength() - 1);
		if (text) this.quill.insertText(at, text, 'user');
		this.setLastSelection({ index: at + text.length, length: 0 });
		if (this.hasFocus()) this.quill.setSelection(this.lastSelection);
		else if (setSelectionWhenBlurred) this.quill.setSelection(this.lastSelection, 0, 'silent');
	}

	/** replaces the last selection with `contents`; returns the delta inserted */
	insertContentsAtCursor(
		contents: TextyContents,
		setSelection = true,
		source: Source = 'user',
		{ matchBlockFormat = false } = {}
	): any {
		const Delta = this.Quill.import('delta');
		let inserted = new Delta(contents.contents);
		if (matchBlockFormat) {
			const format = this.getBlockFormat();
			if (format) inserted = convertDeltaToBlockFormat({ delta: inserted, format, omitFinalBlockFormattingLine: true });
		}
		inserted = stripBlockEmbedFormats(inserted);
		const change = new Delta().retain(this.lastSelection.index).delete(this.lastSelection.length).concat(inserted);
		const end = this.lastSelection.index + inserted.length();
		this.setLastSelection({ index: end, length: 0 });
		this.quill.updateContents(change, source);
		if (this.hasFocus() || setSelection) this.quill.setSelection(end, 0, source);
		return inserted;
	}

	updateContents(contents: TextyContents) {
		this.quill.updateContents(new (this.Quill.import('delta'))(contents.contents), 'api');
	}

	getFormats(index?: number): Record<string, any> {
		return this.quill.getFormat(typeof index === 'number' ? index : this.lastSelection.index, 0);
	}

	/** the line formats at `index` (code-block, blockquote, list, indent, border, header), or null */
	getBlockFormat(index?: number): Record<string, any> | null {
		const formats = this.getFormats(index);
		if (!formats) return null;
		const block = Object.fromEntries(Object.entries(formats).filter(([name]) => BLOCK_FORMATS.includes(name)));
		return Object.keys(block).length ? block : null;
	}

	clear({ is_silent = false }: { is_silent?: boolean } = {}) {
		this.setLastSelection({ index: 0, length: 0 });
		this.setContents({ contents: [{ insert: '\n' }] }, { source: is_silent ? 'silent' : 'api' });
	}

	setPlaceholder(html?: string) {
		if (!this.placeholder) {
			this.placeholder = this.quill.addContainer('ql-placeholder');
			hideElFromScreenReaders(this.placeholder);
		}
		if (this.placeholder) this.placeholder.innerHTML = html || '';
	}

	/** the live selection while focused, else the last one */
	getSelection(): Range | null {
		return !this.hasFocus() && this.lastSelection ? this.lastSelection : this.quill.getSelection();
	}

	getBounds(index: number, length?: number) {
		return this.quill.getBounds(index, length);
	}

	getFormat(range?: Range | number) {
		return range ? this.quill.getFormat(range) : this.quill.getFormat(this.lastSelection);
	}

	isEmpty(): boolean {
		return this.quill.getLength() <= 1;
	}

	deleteText(index: number, length: number) {
		this.quill.deleteText(index, length);
	}

	clearHistory() {
		this.quill.history.clear();
	}

	setLastSelection(range?: Range) {
		if (range) this.lastSelection = range;
		else if (this.isEmpty()) this.lastSelection = { index: 0, length: 0 };
		else this.lastSelection = this.quill.getSelection() || this.lastSelection;
	}

	getModules(): any[] {
		return Object.keys(this.quill.options.modules)
			.map((name) => this.quill.getModule(name))
			.filter(Boolean);
	}

	// forces a repaint so the placeholder hides when the first character arrives
	enforceEmptyStateConsistency() {
		if (!this.placeholder) return;
		void this.placeholder.offsetHeight;
		this.placeholder.style.transform = 'translateZ(0)';
		this.placeholder.style.transform = '';
	}
}
