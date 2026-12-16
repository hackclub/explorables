import { getStandardEmoji, parseEmojiName } from '../../shared/emoji';
import {
	type DeltaOp,
	getOpLength,
	isDeltaFormattingOnly,
	isOpEmoji,
	isOpInsert,
	isOpUnsluggedText
} from '../deltaOps';

/** punctuation that ends a mention */
export const MENTION_TERMINATORS = ['.', ',', ';', ':', '?', '!', ']', ')', '*', '_', '~', '>'];
/** mention terminators plus their full-width forms */
export const MENTION_TERMINATORS_WIDE = MENTION_TERMINATORS.concat([
	'。',
	'．',
	'，',
	'、',
	'；',
	'：',
	'？',
	'！',
	'）',
	'］',
	'」',
	'』'
]);
const CJK = /[぀-ゟ゠-ヿㇰ-ㇿ＀-￯가-힯ᄀ-ᇿ㄰-㆏ꥠ-꥿ힰ-퟿㐀-䶿一-鿿⺀-⻿⼀-⿟⿰-⿿、-〿㇀-㇯㈀-㋿㌀-㏿豈-﫿︰-﹏]/;
export const isCJK = (char: string) => !!char && CJK.test(char);

const LOG = 'TABCOMPLETE';
const SLASH_COMMAND = /^\/[a-zA-Z]*?/i;
const NO_SPACE_REMOVAL = [':', '*', '_', '~'];
const MENTION_PREFIXES = ['@', '＠', '+'];
const TRAILING_TERMINATOR = new RegExp(
	`[${MENTION_TERMINATORS_WIDE.join('').replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}]$`
);

export function hasSpaceAndPunctuationAfterMention(quill: any, range: any, punctuation: string[]) {
	const allowed = punctuation.concat([' ']);
	if (!range || range.index < 4) return false;
	const text = quill.getText(range.index - 2, 2);
	const format = quill.getFormat(range.index - 3);
	const char = text.charAt(1);
	return (
		!NO_SPACE_REMOVAL.includes(char) &&
		(allowed.includes(char) || isCJK(char)) &&
		text.charAt(0) === ' ' &&
		!!format?.slackmention &&
		!format.slackmention.unverified
	);
}

export function hasSpaceAndColonAfterMention(quill: any, range: any) {
	if (!range || range.index < 5) return false;
	const format = quill.getFormat(range.index - 4);
	return quill.getText(range.index - 3, 3) === ' : ' && !!format?.slackmention && !format.slackmention.unverified;
}

export function hasSpaceAndApostropheAfterMention(quill: any, range: any) {
	if (!range || range.index < 6) return false;
	const format = quill.getFormat(range.index - 5);
	return (
		quill.getText(range.index - 4, 4).search(/ ['‘’]s /) !== -1 &&
		!!format?.slackmention &&
		!format.slackmention.unverified
	);
}

export interface TabCompleteMatch {
	match: string;
	index: number;
}

export interface TabCompleteInsertData {
	text: string;
	format?: Record<string, any>;
	slackemoji?: { text: string };
	ensure_preceding_space?: boolean;
	contents?: any;
	reopenAfterSelection?: boolean;
}

export interface MenuAnchor {
	top: number;
	left: number;
	bottom: number;
	right: number;
}

/** options slack's TextyAutocomplete passes as `modules.tabcomplete` */
export interface TabCompleteOptions {
	getMatch(
		text: string,
		isUserSolicited: boolean,
		startIndex: number,
		formatOp: DeltaOp
	): TabCompleteMatch | null | undefined;
	search(query: string, done: () => void): void;
	onSelect(info: { fromKeyboard: boolean }): void;
	getInsertDataFromActiveResult(): TabCompleteInsertData | null | undefined;
	shouldDisplayResults(isUserSolicited: boolean): boolean;
	canCompleteOnEmptyQuery?(): boolean;
	isOpen(): boolean;
	getMatchText(): string | undefined;
	getMatchIndex(): number | undefined;
	getMenuAnchorIndex?(): number | undefined;
	getReplaceStartIndex?(): number | undefined;
	transformMatchIndex?(matchIndex: number, replaceStartIndex?: number): void;
	getMatchResults(): unknown[] | undefined;
	setSearchInFlight(query: string | null): void;
	getSearchInFlight(): string | null;
	getSelectedIndex(): number | undefined;
	clearMatchState(): void;
	onRequestOpen(): void;
	onRequestClose(reason?: string): void;
	onArrowKey(keyCode: number): boolean | undefined;
	clearSelectedIndex(): void;
	possiblySelectFirstItem(callback: () => void, flushed?: boolean): void;
	positionMenu(anchor: MenuAnchor, container: DOMRect): void;
	onInit(api: {
		hideMenu: (o?: any) => void;
		ariaExpand: (o: boolean) => void;
		ariaActiveDescendant: (i?: number) => void;
		performSelection: (o?: any) => void;
		searchCurrentMatch: () => void;
	}): void;
	abortSearch?(): void;
	isAwaitingRows?(): boolean;
	tooltipIsShowing?(): boolean;
	tooltipShow?(el: Element): void;
	tooltipHide?(): void;
	refocusOnMenuClose?: boolean;
	skipAriaExpanded?: boolean;
	useWysiwyg?: boolean;
}

const noop = () => {};

/** slack's `tabcomplete` module: finds the token at the cursor, drives the menu and inserts the pick */
export function getTabCompleteModule(QuillClass: any) {
	const Module = QuillClass.import('core/module');
	const Delta = QuillClass.import('delta');
	return class TabComplete extends Module {
		declare quill: any;
		declare options: TabCompleteOptions & Record<string, any>;
		pendingCompletionTimeout: ReturnType<typeof setTimeout> | undefined;
		isUnmounted = false;
		state: any = {
			prevInsertObject: null,
			isInComposition: false,
			isSelectingOption: false,
			selectionJustHappened: false,
			compositionTimer: null,
			isDismissingMenu: false,
			reopenAfterSelection: false
		};

		constructor(quill: any, options: TabCompleteOptions) {
			super(quill, {
				tooltipIsShowing: () => false,
				tooltipShow: noop,
				tooltipHide: noop,
				useWysiwyg: true,
				...options
			});
			for (const name of [
				'onEscape',
				'onCompositionStart',
				'onCompositionEnd',
				'onTextChange',
				'onSelectionChange',
				'onTab',
				'maybeCompleteAtCursor',
				'hideMenu',
				'ariaExpand',
				'ariaActiveDescendant',
				'performSelection',
				'searchCurrentMatch'
			]) {
				(this as any)[name] = (this as any)[name].bind(this);
			}
			this.listen();
			this.options.onInit({
				hideMenu: this.hideMenu,
				ariaExpand: this.ariaExpand,
				ariaActiveDescendant: this.ariaActiveDescendant,
				performSelection: this.performSelection,
				searchCurrentMatch: this.searchCurrentMatch
			});
		}

		unload() {
			this.isUnmounted = true;
			this.quill.root.removeEventListener('compositionstart', this.onCompositionStart);
			this.quill.root.removeEventListener('compositionend', this.onCompositionEnd);
			this.hideMenu();
			setTimeout(() => (this.state = null), 0);
		}

		listen() {
			this.quill.on('text-change', this.onTextChange);
			this.quill.on('selection-change', this.onSelectionChange);
			this.quill.root.addEventListener('compositionstart', this.onCompositionStart);
			this.quill.root.addEventListener('compositionend', this.onCompositionEnd);
			for (const key of [38, 40]) this.quill.keyboard.addBinding({ key, handler: () => this.onUpDownArrow(key) });
			for (const key of [37, 39]) this.quill.keyboard.addBinding({ key, handler: () => this.onLeftRightArrow() });
		}

		ariaExpand(expanded: boolean) {
			const root = this.quill.root;
			if (!root) return;
			if (root.getAttribute('role') === 'combobox' && !this.options.skipAriaExpanded)
				root.setAttribute('aria-expanded', String(!!expanded));
			if (!expanded) root.removeAttribute('aria-activedescendant');
		}

		ariaActiveDescendant(index?: number) {
			const root = this.quill.root;
			if (!root) return;
			if (typeof index !== 'number') return void root.removeAttribute('aria-activedescendant');
			root.setAttribute('aria-activedescendant', index >= 0 ? `tab_complete_ui_item_${index}` : '');
		}

		onUpDownArrow(key: number) {
			return !this.isMenuOpen() || this.options.onArrowKey(key);
		}

		onLeftRightArrow() {
			if (this.isMenuOpen()) this.options.clearSelectedIndex();
			return true;
		}

		onHome() {
			if (this.isMenuOpen()) this.options.clearSelectedIndex();
			return false;
		}

		onEnd() {
			if (this.isMenuOpen()) this.options.clearSelectedIndex();
			return false;
		}

		onEscape() {
			return this.closeMenu('dismiss');
		}

		closeMenu(reason: string) {
			if (!this.isMenuOpen()) return false;
			this.state.isDismissingMenu = true;
			this.hideMenu({ reason });
			setTimeout(() => this.state && (this.state.isDismissingMenu = false), 0);
			return true;
		}

		onTab(event?: KeyboardEvent) {
			if (event?.shiftKey) return false;
			if (this.isMenuOpen()) {
				if (this.options.isAwaitingRows?.()) return true;
				const flushed = this.flushPendingCompletion('user');
				this.options.possiblySelectFirstItem(() => this.onEnter(null), flushed);
				return true;
			}
			this.options.setSearchInFlight(null);
			if (this.quill.getLength() === 1) return false;
			const matchText = this.options.getMatchText();
			const match = this.getCurrentMatchAtCursor(true);
			if (match && matchText === match.text) return false;
			this.completeAtCursor({ isUserSolicited: true }, match);
			return false;
		}

		onCompositionStart() {
			this.state.isInComposition = true;
			if (this.state.compositionTimer) clearTimeout(this.state.compositionTimer);
		}

		onCompositionEnd() {
			this.state.compositionTimer = setTimeout(() => {
				this.state.isInComposition = false;
				if (!this.isMenuOpen()) this.maybeCompleteAtCursor('user');
			}, 0);
		}

		onTextChange(delta: any, _old: any, source: string) {
			if (!this.state) return;
			if (source !== 'user' && this.isMenuOpen()) {
				const matchIndex = this.options.getMatchIndex();
				if (typeof matchIndex === 'number') {
					const next = delta.transformPosition(matchIndex, true);
					const replaceStart = this.options.getReplaceStartIndex?.();
					const nextReplaceStart = replaceStart === undefined ? undefined : delta.transformPosition(replaceStart, true);
					if (next !== matchIndex || nextReplaceStart !== replaceStart)
						this.options.transformMatchIndex?.(next, nextReplaceStart);
				}
			}
			if (isDeltaFormattingOnly(delta)) return;
			const range = this.quill.getSelection();
			if (!range) return;
			if (delta.length() === 1 && isOpInsert(delta.ops[0])) {
				setTimeout(() => {
					const selection = this.quill.getSelection();
					if (selection && selection.index === 0 && selection.length === 0 && this.quill.getLength() - 1 === 1)
						this.quill.setSelection(1, 0);
				}, 0);
			}
			if (this.state.selectionJustHappened && !this.state.isInComposition) {
				this.state.selectionJustHappened = false;
				if (hasSpaceAndPunctuationAfterMention(this.quill, range, MENTION_TERMINATORS)) {
					return void setTimeout(() => {
						this.quill.deleteText(range.index - 2, 1);
						this.quill.setSelection(range.index - 1, 0);
						this.hideMenu();
					}, 0);
				}
			}
			if (hasSpaceAndColonAfterMention(this.quill, range)) {
				return void setTimeout(() => {
					this.quill.deleteText(range.index - 3, 1);
					this.quill.setSelection(range.index - 1, 0);
					this.hideMenu();
				}, 0);
			}
			if (hasSpaceAndApostropheAfterMention(this.quill, range)) {
				return void setTimeout(() => {
					this.quill.deleteText(range.index - 4, 2);
					this.quill.insertText(range.index - 4, '’');
					this.quill.setSelection(range.index - 1, 0);
					this.hideMenu();
				}, 0);
			}
			this.scheduleCompletion(source);
		}

		scheduleCompletion(source: string) {
			if (this.state.isSelectingOption) return;
			if (this.pendingCompletionTimeout) clearTimeout(this.pendingCompletionTimeout);
			this.options.abortSearch?.();
			this.pendingCompletionTimeout = setTimeout(() => {
				this.pendingCompletionTimeout = undefined;
				this.maybeCompleteAtCursor(source);
			}, 0);
		}

		maybeCompleteAtCursor(source: string) {
			if (this.isUnmounted || !this.state || this.state.isDismissingMenu) return;
			this.options.setSearchInFlight(null);
			if (this.quill.getLength() <= 1 && !this.options.canCompleteOnEmptyQuery?.()) return void this.hideMenu();
			if (source !== 'user') {
				if (this.options.isAwaitingRows?.()) this.completeAtCursor({ isUserSolicited: false });
				return;
			}
			this.completeAtCursor({ isUserSolicited: false });
		}

		isCursorWithinMention(range: any) {
			if (!range || range.length > 0 || range.index === 0) return false;
			const here = this.quill.getFormat(range).slackmention;
			if (here && range.index < this.quill.getLength() - 1 && this.quill.getFormat(range.index + 1).slackmention)
				return true;
			const next = this.quill.getFormat(range.index + 1).slackmention;
			return !!here && !!next && here.id === next.id;
		}

		isSlashCommand(range: any) {
			if (!range || range.length > 0 || range.index === 0) return false;
			return SLASH_COMMAND.test(this.quill.getText());
		}

		maybeShowTooltip(range: any, source: string) {
			if (this.isMenuOpen()) return;
			const withinMention = this.isCursorWithinMention(range);
			if (!withinMention && this.options.tooltipIsShowing?.()) return void this.options.tooltipHide?.();
			const native = this.quill.selection.getNativeRange();
			const parent = native?.start?.node?.parentNode as Element | undefined;
			const classes = parent?.classList;
			if (classes?.contains('c-member_slug--unverified') && range && range.length === 0)
				return void this.maybeCompleteAtCursor(source);
			if (withinMention && classes?.contains('ts_tip_texty') && !this.options.tooltipIsShowing?.())
				this.options.tooltipShow?.(parent!);
		}

		hideAndReset() {
			this.closeMenu('blur');
			this.resetPrevMatchState();
		}

		isMenuOpen() {
			return this.options.isOpen();
		}

		onSelectionChange(range: any, _old: any, source: string) {
			if (!this.state) return;
			const hasSelection = range && range.length > 0;
			const withinMention = this.isCursorWithinMention(range);
			const selecting = this.state.isSelectingOption;
			if (hasSelection && this.isMenuOpen()) return void this.options.clearSelectedIndex();
			if (!selecting && range) return void this.maybeShowTooltip(range, source);
			if (
				!((withinMention && !hasSelection) || this.isSlashCommand(range) || this.state.isInComposition || selecting)
			) {
				this.options.setSearchInFlight(null);
				this.hideMenu({ fromSelection: true, reason: 'blur' });
			}
			if (!range) {
				this.closeMenu('blur');
				this.resetPrevMatchState();
			}
		}

		getCurrentMatchAtCursor(isUserSolicited: boolean) {
			const range = this.quill.getSelection();
			if (!range) return;
			let end = range.index + range.length;
			if (
				range.index > 0 &&
				range.length === 0 &&
				this.quill.getFormat(range).slackmention &&
				this.quill.getText(range.index - 1, 1) !== '\n'
			) {
				const afterSpace = this.quill.getText(range.index - 1, 1) === ' ';
				const mentionStart = range.index === 1 || !this.quill.getFormat(range.index - 2, 0).slackmention;
				if (!(afterSpace && mentionStart)) {
					const label = this.quill.getFormat(range).slackmention.label;
					while (this.quill.getFormat(end).slackmention && this.quill.getFormat(end).slackmention.label === label)
						end += 1;
					end -= 1;
				}
			}
			const { searchText, searchTextIndex } = this.textBetweenLastTokenAndIndex(end);
			return this.getMatch(searchText, searchTextIndex, isUserSolicited, {
				insert: '\n',
				attributes: this.quill.getFormat(range)
			});
		}

		completeAtCursor(
			{ isUserSolicited = false }: { isUserSolicited?: boolean },
			match?: { text: string; index: number }
		) {
			const current = match || this.getCurrentMatchAtCursor(isUserSolicited);
			if (!current) {
				this.resetPrevMatchState();
				this.hideMenu();
				return;
			}
			this.search({ match: current, isUserSolicited });
		}

		search({ match, isUserSolicited = false }: { match: { text: string; index: number }; isUserSolicited?: boolean }) {
			if (this.options.getSearchInFlight() === match.text) return;
			this.state.prevInsertObject = null;
			this.options.setSearchInFlight(match.text);
			this.options.search(match.text, () => this.state && this.handleSearchResults(isUserSolicited));
		}

		handleSearchResults(isUserSolicited = false) {
			const matchText = this.options.getMatchText() || '';
			if (!this.hasResults() || (!matchText.length && !this.options.canCompleteOnEmptyQuery?.()))
				return void this.hideMenu();
			if (!this.options.shouldDisplayResults(isUserSolicited)) return void this.hideMenu();
			this.showMenu();
		}

		onEnter(event: any) {
			if ((event && event.shiftKey) || !this.isMenuOpen()) return false;
			if (this.state.isInComposition) return true;
			if (this.options.isAwaitingRows?.()) {
				this.hideMenu();
				return false;
			}
			const flushed = this.flushPendingCompletion('user');
			if (flushed && !this.getCurrentMatchAtCursor(false)) return false;
			this.options.possiblySelectFirstItem(() => this.performSelection({ fromKeyboard: true }), flushed);
			return true;
		}

		onOptionSelected(data = this.options.getInsertDataFromActiveResult()) {
			if (!data || !this.hasResults()) return false;
			this.state.reopenAfterSelection = !!data.reopenAfterSelection;
			if (data.contents) {
				this.state.isSelectingOption = true;
				this.quill.setContents(data.contents);
				this.state.prevInsertObject = { text: this.quill.getText() };
				this.quill.setSelection(this.state.prevInsertObject.text.length, 0);
				this.state.isSelectingOption = false;
				this.options.setSearchInFlight(null);
				return true;
			}
			let emoji = data.slackemoji ? { ...data.slackemoji } : null;
			let text = data.text;
			if (emoji) text = `${data.text}${emoji.text}`;
			let searched = this.options.getSearchInFlight() || this.options.getMatchText() || '';
			let deleteLength = searched.length;
			if (!this.options.getSearchInFlight() && this.state.prevInsertObject) {
				searched = this.state.prevInsertObject.text;
				deleteLength = this.state.prevInsertObject.length || this.state.prevInsertObject.text.length;
			}
			const typed = this.options.getMatchText() || '';
			const typedQuery = (MENTION_PREFIXES.includes(typed.charAt(0)) ? typed.slice(1) : typed).toLowerCase();
			if (!text.toLowerCase().includes(typedQuery)) text += TRAILING_TERMINATOR.exec(typed)?.[0] ?? '';
			const matchIndex = this.options.getMatchIndex() ?? 0;
			const charAfter = this.quill.getText(matchIndex + deleteLength, 1);
			const needsTrailingSpace = !MENTION_TERMINATORS_WIDE.concat([' ']).includes(charAfter);
			const charBefore = this.quill.getText(matchIndex - 1, 1);
			const needsLeadingSpace = matchIndex > 0 && !!data.ensure_preceding_space && isCJK(charBefore);
			const change = new Delta();
			let retain = matchIndex;
			const formats = this.getInheritableFormats(retain);
			const inCode = formats.code || formats['code-block'];
			const inLink = formats.link;
			if (emoji && (inCode || inLink)) emoji = null;
			if (matchIndex > 0 && !needsLeadingSpace && !data.text && emoji && /^(:skin-tone-[2-6]:)$/.test(emoji.text)) {
				const previous = this.quill.getContents(matchIndex - 1, 1).ops[0];
				if (isOpEmoji(previous)) {
					const parsed = parseEmojiName(
						previous.insert.slackemoji.text.replace(/^:|:$/g, '').replace(/::skin-tone-.*$/, '')
					);
					if (getStandardEmoji(parsed.name)?.skinVariations) {
						retain -= 1;
						deleteLength += 1;
						emoji.text = `:${parsed.name}:${emoji.text}`;
					}
				}
			}
			change.retain(retain);
			const textLower = text.toLowerCase();
			const existing = this.quill.getText(matchIndex, text.length).toLowerCase();
			if (emoji || textLower === searched.toLowerCase() || existing !== textLower) change.delete(deleteLength);
			else change.delete(Math.max(text.length, deleteLength));
			if (needsLeadingSpace) change.insert(' ', formats);
			const overrideLink = !!data.format?.overrideLink;
			if (emoji) {
				if (data.text) change.insert(data.text);
				change.insert({ slackemoji: emoji }, formats);
			} else if (this.options.useWysiwyg && (inCode || (inLink && !overrideLink))) change.insert(text, { ...formats });
			else change.insert(text, { ...formats, ...data.format });
			if (needsTrailingSpace) change.insert(' ', overrideLink ? { ...formats, ...data.format } : formats);
			this.state.isSelectingOption = true;
			this.quill.updateContents(change, 'user');
			let spaces = 1;
			if (needsLeadingSpace || needsTrailingSpace || charAfter === ' ') {
				if (needsLeadingSpace && (needsTrailingSpace || charAfter === ' ')) spaces = 2;
			} else spaces = 0;
			const prefixLength = data.text ? data.text.length : 0;
			this.quill.setSelection(matchIndex + (emoji ? prefixLength + 1 : text.length) + spaces, 0);
			this.state.isSelectingOption = false;
			this.options.setSearchInFlight(null);
			this.state.prevInsertObject = { text };
			if (emoji) this.state.prevInsertObject.length = prefixLength + 1;
			this.state.selectionJustHappened = true;
			return true;
		}

		getInheritableFormats(index: number) {
			const formats = this.quill.getFormat(index + 1);
			delete formats.slackmention;
			if (formats.slackslug) formats.slackslug = null;
			return formats;
		}

		textBetweenLastTokenAndIndex(index: number) {
			const { ops } = this.quill.getContents(0, index);
			let tail: DeltaOp[];
			if (this.quill.getFormat(index).slackmention) tail = ops.slice(-1);
			else {
				let start = ops.length;
				while (start > 0 && isOpUnsluggedText(ops[start - 1])) start--;
				tail = ops.slice(start);
			}
			const searchText = tail.reduce((text: string, op: DeltaOp) => (op.insert ? text + op.insert : text), '');
			const after = this.quill.getLength() - index - 1;
			const tailLength = tail.reduce((sum, op) => sum + getOpLength(op), 0);
			return { searchText, searchTextIndex: this.quill.getLength() - tailLength - after - 1 };
		}

		getMatch(text: string, startIndex = 0, isUserSolicited = false, formatOp?: DeltaOp) {
			if (!text && !this.options.canCompleteOnEmptyQuery?.()) return;
			const match = this.options.getMatch(text, isUserSolicited, startIndex, formatOp ?? {});
			if (match) return { text: match.match, index: match.index + startIndex };
		}

		showMenu() {
			this.options.tooltipHide?.();
			this.options.onRequestOpen();
			const index = this.options.getMenuAnchorIndex?.() ?? this.options.getMatchIndex();
			const bounds = this.quill.getBounds(index);
			const container = this.quill.container.getBoundingClientRect();
			const left = bounds.left + container.left;
			const top = bounds.top + container.top;
			this.options.positionMenu({ top, left, bottom: top + bounds.height, right: left }, container);
		}

		hideMenu({ fromSelection, reason = 'other' }: { fromSelection?: boolean; reason?: string } = {}) {
			if (!this.isMenuOpen()) return;
			this.options.onRequestClose(reason);
			if (fromSelection || this.state?.isInComposition || this.options.refocusOnMenuClose === false) return;
			try {
				if (this.quill.hasFocus()) {
					const selection = this.quill.getSelection();
					if (selection) {
						this.quill.blur();
						this.quill.focus({ preventScroll: true });
						this.quill.setSelection(selection);
					}
				}
			} catch {}
		}

		flushPendingCompletion(source: string) {
			if (!this.pendingCompletionTimeout) return false;
			clearTimeout(this.pendingCompletionTimeout);
			this.pendingCompletionTimeout = undefined;
			this.maybeCompleteAtCursor(source);
			return true;
		}

		resetPrevMatchState() {
			this.clearPrevMatch();
			this.options.setSearchInFlight(null);
			if (this.state) this.state.prevInsertObject = null;
		}

		clearPrevMatch() {
			this.options.clearMatchState();
		}

		performSelection({ fromKeyboard = false } = {}) {
			const data = this.options.getInsertDataFromActiveResult();
			const selected = this.onOptionSelected(data);
			const reopen = selected && this.state.reopenAfterSelection;
			this.state.reopenAfterSelection = false;
			if (selected) this.options.onSelect({ fromKeyboard });
			this.clearPrevMatch();
			this.hideMenu({ reason: selected ? 'select' : 'other' });
			if (reopen) this.reopenAtCursor();
		}

		reopenAtCursor() {
			const index = this.quill.getSelection()?.index;
			if (index === undefined) return;
			setTimeout(() => {
				if (this.isUnmounted || !this.state || !this.quill.hasFocus()) return;
				const range = this.quill.getSelection();
				if (range && !(range.length > 0) && range.index === index) this.maybeCompleteAtCursor('user');
			}, 0);
		}

		searchCurrentMatch() {
			const text = this.options.getMatchText();
			const index = this.options.getMatchIndex();
			if (text === undefined || index === undefined) return void this.hideMenu();
			this.options.setSearchInFlight(null);
			this.search({ match: { text, index } });
		}

		getNumResults() {
			return this.options.getMatchResults()?.length ?? 0;
		}

		hasResults() {
			return this.getNumResults() > 0;
		}
	};
}

export { LOG as TABCOMPLETE_LOG_LABEL };
