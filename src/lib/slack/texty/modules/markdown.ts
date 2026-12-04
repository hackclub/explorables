import {
	type DeltaOp,
	doesAttributesContainBlockFormatting,
	getFormatAtIndex,
	getOpAtIndex,
	getTextForRegex,
	getTextFromOps,
	isOpRetain,
	isOpStringInsert,
	isOpTextItem
} from '../deltaOps';
import { delimiterFormats, delimiterRegexes } from '../markdownRegexes';
import { convertShortcutToBlockFormat } from './keyboard';

const delimiters = Object.keys(delimiterFormats);

function getDelta(Quill: any): any {
	return Quill.import('delta');
}

/** the single typed delimiter in a change delta, and where it went */
function getMarkdownDelimiterData(change: any): { delimiter: string; position: number } | null {
	if (!change) return null;
	const ops: DeltaOp[] = change.ops;
	let delimiter: string | undefined;
	let position: number | undefined;
	if (ops?.length) {
		if (ops.length === 1 && isOpTextItem(ops[0])) {
			position = 0;
			delimiter = ops[0].insert;
		} else if (ops.length === 2 && isOpRetain(ops[0]) && isOpTextItem(ops[1])) {
			position = ops[0].retain;
			delimiter = ops[1].insert;
		}
	}
	return delimiter && typeof position === 'number' && delimiters.includes(delimiter) ? { delimiter, position } : null;
}

export function buildLocalBlockQuoteMarkdownChangeDelta(Delta: any, contents: any, change: any): any {
	if (!contents || !change) return new Delta();
	const { delimiter, position } = getMarkdownDelimiterData(change) || {};
	if (!delimiter || typeof position !== 'number' || (delimiter !== '>' && delimiter !== '＞')) return new Delta();
	const text = getTextFromOps(contents.ops);
	if (text.charAt(position - 1) !== '\n' && position !== 0) return new Delta();
	const format = getFormatAtIndex(contents, position);
	const isUnborderedQuote = format?.blockquote && !format?.border;
	if (doesAttributesContainBlockFormatting(format || {}) && !isUnborderedQuote) return new Delta();
	const result = new Delta().retain(position).delete(1);
	const lineEnd = text.indexOf('\n', position);
	const lineFormat: Record<string, unknown> = { blockquote: true };
	if (isUnborderedQuote) lineFormat.border = 1;
	if (lineEnd !== -1)
		return result
			.retain(lineEnd - position - 1)
			.delete(1)
			.insert('\n', lineFormat);
	return result.retain(text.length - position - 1).insert('\n', lineFormat);
}

export function buildLocalCodeBlockMarkdownChangeDelta(
	Delta: any,
	contents: any,
	change: any
): { action: 'noop' | 'insert' | 'remove'; delta: any } {
	const noop = { action: 'noop' as const, delta: new Delta() };
	if (!contents || !change) return noop;
	const { delimiter, position } = getMarkdownDelimiterData(change) || {};
	if (!delimiter || typeof position !== 'number' || (delimiter !== '`' && delimiter !== '｀')) return noop;
	const fenceStart = position - 2;
	const fenceEnd = position + 1;
	const text = getTextFromOps(contents.ops);
	const fence = text.substring(fenceStart, fenceEnd);
	if (fence !== '```' && fence !== '｀｀｀') return noop;
	const format = getFormatAtIndex(contents, position);
	const formatBefore = getFormatAtIndex(contents, fenceStart - 1);
	const border =
		format?.blockquote || (formatBefore?.['code-block'] && (formatBefore?.border || 0) >= 1) ? 1 : undefined;
	if (format?.code) return noop;
	const inCodeBlock = format?.['code-block'];
	const charBefore = text.charAt(fenceStart - 1);
	const charAfter = text.charAt(fenceEnd);
	const result = new Delta().retain(fenceStart).delete(3);
	if (inCodeBlock) {
		if (charAfter === '\n') return { action: 'remove', delta: result.retain(1).insert('\n') };
		return noop;
	}
	if (charBefore !== '\n' && fenceStart !== 0) result.insert('\n', { ...format });
	const lineEnd = text.indexOf('\n', position);
	const lineFormat: Record<string, unknown> = { 'code-block': true };
	if (typeof border === 'number') lineFormat.border = border;
	if (lineEnd !== -1) {
		result
			.retain(lineEnd - position - 1)
			.delete(1)
			.insert('\n', lineFormat);
		return { action: 'insert', delta: result };
	}
	result.retain(text.length - position - 1).insert('\n', lineFormat);
	return { action: 'insert', delta: result };
}

export function findPotentialMatchBounds({
	lineText,
	delimiter,
	position
}: {
	lineText: string;
	delimiter: string;
	position: number;
}): { matchStart: number; matchEnd: number } | null {
	if (!lineText || !delimiter || typeof position !== 'number') return null;
	let other: number | undefined;
	for (let i = position - 1; i >= 0; i--) {
		if (lineText[i] === delimiter) {
			other = i;
			break;
		}
	}
	if (other === undefined) {
		for (let i = position + 1; i < lineText.length; i++) {
			if (lineText[i] === delimiter) {
				other = i;
				break;
			}
		}
	}
	if (other === undefined) return null;
	const start = Math.min(position, other);
	const end = Math.max(position, other);
	return { matchStart: start > 0 ? start - 1 : start, matchEnd: Math.min(Math.max(end + 2, end), lineText.length) };
}

export function buildLocalMarkdownChangeDelta(Delta: any, contents: any, change: any): any {
	if (!contents || !change) return new Delta();
	const { delimiter, position } = getMarkdownDelimiterData(change) || {};
	if (!delimiter || typeof position !== 'number') return new Delta();
	let result = new Delta();
	let lineStart = 0;
	contents.eachLine((line: any, lineFormat: Record<string, unknown>) => {
		const lineText = getTextForRegex(line?.ops);
		const lineEnd = lineStart + (lineText ? lineText.length : 0) + 1;
		if (position >= lineStart && position < lineEnd && !lineFormat['code-block']) {
			const { matchStart, matchEnd } =
				findPotentialMatchBounds({ lineText, delimiter, position: position - lineStart }) || {};
			const candidate = lineText?.substring(matchStart || 0, matchEnd);
			if (candidate) {
				const regex = delimiterRegexes[delimiter];
				const format = delimiterFormats[delimiter];
				const offset = lineStart;
				candidate.replace(regex, (_match: string, prefix: string, inner: string) => {
					result = new Delta()
						.retain(offset)
						.retain(matchStart || 0)
						.retain(prefix.length - 1)
						.delete(1)
						.retain(inner.length, { [format]: true })
						.delete(1);
					return _match;
				});
			}
		}
		lineStart = lineEnd;
	});
	return result;
}

function getChangeDeltaInsertData(change: any): { position: number; insert: string; insertLength: number } | null {
	const ops: DeltaOp[] | undefined = change?.ops;
	if (ops?.length === 2 && isOpRetain(ops[0]) && isOpTextItem(ops[1])) {
		const insert = isOpStringInsert(ops[1]) ? ops[1].insert : '';
		return { position: ops[0].retain, insert, insertLength: insert.length };
	}
	return null;
}

/** wraps text typed between two existing delimiters, as in `*a|*` + `b` */
function buildInsertBetweenDelimitersChangeDelta(Delta: any, contents: any, change: any): any {
	if (!contents || !change) return new Delta();
	const { position, insert, insertLength } = getChangeDeltaInsertData(change) || {};
	if (typeof position !== 'number' || !insert) return new Delta();
	const { op, opIndex } = getOpAtIndex(contents, position);
	if (opIndex < 0 || !isOpTextItem(op)) return new Delta();
	const offset = position - opIndex;
	const text = isOpStringInsert(op) ? op.insert : '';
	const before = offset - 1;
	const after = offset + (insertLength ?? 0);
	const delimiter = text.charAt(before);
	if (delimiter !== text.charAt(after) || !delimiters.includes(delimiter) || insert.includes(delimiter)) {
		return new Delta();
	}
	const candidate = text.substring(before - 1, after + 1);
	const regex = delimiterRegexes[delimiter];
	if (!regex || !candidate.match(regex)) return new Delta();
	const format = getFormatAtIndex(contents, position) || {};
	if (format['code-block'] || format.code) return new Delta();
	return new Delta()
		.retain(opIndex)
		.retain(before)
		.delete(1)
		.retain(insertLength ?? 0, { [delimiterFormats[delimiter]]: true })
		.delete(1);
}

function getAppliedFormatsFromDelta(delta: any): string[] {
	const formats = new Set<string>();
	if (delta.length()) {
		for (const op of delta.ops as DeltaOp[]) {
			if (isOpRetain(op) && op.attributes) for (const name of Object.keys(op.attributes)) formats.add(name);
		}
	}
	return [...formats];
}

export interface SlackMarkdownOptions {
	convertHeaders?: boolean;
	maxHeaderLevel?: number;
	convertHorizontalRule?: boolean;
	screenreaderAnnouncement?: (message: string) => void;
}

/** factory for Slack's `slackmarkdown` module: typed markdown, `# ` headings and `--- ` dividers */
export function getSlackMarkdownModule(Quill: any): any {
	const Module = Quill.import('core/module');
	const Delta = getDelta(Quill);
	class SlackMarkdown extends Module {
		declare options: SlackMarkdownOptions;
		formatsToRestoreOnBackspace: string[] | null = null;
		formatsAppliedInQueue: string[] | null = null;
		wasBlurredAtIndex: number | null = null;

		constructor(quill: any, options: SlackMarkdownOptions) {
			super(quill, options);
			this.formatHorizontalRule = this.formatHorizontalRule.bind(this);
			this.formatHeader = this.formatHeader.bind(this);
			this.resetFormatsToRestore = this.resetFormatsToRestore.bind(this);
			this.onSelectionChange = this.onSelectionChange.bind(this);
			this.onBackspace = this.onBackspace.bind(this);
			this.listen();
		}

		unload(): void {
			this.quill.root.removeEventListener('compositionstart', this.resetFormatsToRestore);
		}

		listen(): void {
			this.quill.on('selection-change', this.onSelectionChange);
			this.quill.on('text-change', this.resetFormatsToRestore);
			this.quill.root.addEventListener('compositionstart', this.resetFormatsToRestore);
			if (this.options.convertHorizontalRule) {
				this.quill.keyboard.addBinding(
					{
						key: ' ',
						ctrlKey: null,
						shiftKey: null,
						altKey: null,
						collapsed: true,
						format: { 'code-block': false, code: false },
						prefix: /^---$/,
						offset: 3
					},
					this.formatHorizontalRule
				);
			}
			if (this.options.convertHeaders) {
				this.quill.keyboard.addBinding(
					{
						key: ' ',
						ctrlKey: null,
						shiftKey: null,
						altKey: null,
						collapsed: true,
						format: { header: false, 'code-block': false, code: false, list: false, blockquote: false },
						prefix: new RegExp(`^#{1,${this.options.maxHeaderLevel ?? 2}}$`)
					},
					this.formatHeader
				);
			}
		}

		onSelectionChange(range: any, oldRange: any): void {
			if (!this.formatsToRestoreOnBackspace) return;
			if (!range) {
				this.wasBlurredAtIndex = oldRange.index;
			} else if (typeof this.wasBlurredAtIndex === 'number') {
				if (this.wasBlurredAtIndex !== range.index) this.resetFormatsToRestore();
				this.wasBlurredAtIndex = null;
			} else {
				this.resetFormatsToRestore();
			}
		}

		/** keyboard hook: a backspace at a heading start drops the heading, otherwise restores formats markdown just closed */
		onBackspace(event: { range?: any; context?: any }): boolean {
			if (
				this.options.convertHeaders &&
				event?.context?.format?.header &&
				event.context.offset === 0 &&
				event.range?.length === 0
			) {
				this.quill.formatLine(event.range.index, 1, 'header', false, 'user');
				return true;
			}
			if (this.formatsToRestoreOnBackspace?.length) {
				for (const name of this.formatsToRestoreOnBackspace) this.quill.format(name, true);
				this.formatsToRestoreOnBackspace = null;
			}
			return false;
		}

		resetFormatsToRestore(): void {
			this.formatsToRestoreOnBackspace = null;
		}

		formatHorizontalRule(range: any): void {
			const index = range.index - 3;
			this.quill.deleteText(index, 3);
			this.quill.insertEmbed(index, 'slackhorizontalrule', true);
			this.quill.setSelection(index + 1, 'silent');
			this.quill.removeFormat(index + 1);
			this.options.screenreaderAnnouncement?.('Divider added');
		}

		formatHeader(range: any, context: any): boolean {
			if (context.offset > (this.options.maxHeaderLevel ?? 2)) return true;
			convertShortcutToBlockFormat(Quill, this.quill, {
				format: { header: context.offset },
				range,
				replacementLength: context.offset,
				charToInsert: ' ',
				source: 'user'
			});
			return false;
		}

		afterTextChangeQueue(): void {
			if (this.formatsAppliedInQueue) {
				this.formatsToRestoreOnBackspace = this.formatsAppliedInQueue;
				const format = this.quill.getFormat() || {};
				const restore = this.formatsToRestoreOnBackspace;
				for (let i = 0; i < restore.length; i++) {
					const name = restore[i];
					if (format[name]) {
						this.quill.format(name, false);
					} else {
						restore.splice(i, 1);
						i -= 1;
					}
				}
			}
			this.formatsAppliedInQueue = null;
		}

		buildTextChangeDelta(
			contents: any,
			{ initialTextChangeDelta, useWysiwyg = false, formattingOnly = false }: Record<string, any> = {}
		): any {
			if (!contents || !initialTextChangeDelta || !useWysiwyg || formattingOnly) return;
			let change = buildLocalMarkdownChangeDelta(Delta, contents, initialTextChangeDelta);
			if (change.length() !== 0) {
				const applied = getAppliedFormatsFromDelta(change);
				this.formatsAppliedInQueue = applied.length ? applied : null;
			}
			if (change.length() === 0)
				change = buildInsertBetweenDelimitersChangeDelta(Delta, contents, initialTextChangeDelta);
			if (change.length() === 0)
				change = buildLocalCodeBlockMarkdownChangeDelta(Delta, contents, initialTextChangeDelta).delta;
			if (change.length() === 0)
				change = buildLocalBlockQuoteMarkdownChangeDelta(Delta, contents, initialTextChangeDelta);
			return change;
		}
	}
	return SlackMarkdown;
}
