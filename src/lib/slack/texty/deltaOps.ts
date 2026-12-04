import { markdownLinkRegex } from './markdownRegexes';

/** attributes on a delta op */
export type OpAttributes = Record<string, any>;

/** one op of a Quill delta */
export interface DeltaOp {
	insert?: string | Record<string, any>;
	retain?: number;
	delete?: number;
	attributes?: OpAttributes;
}

export interface StringInsertOp extends DeltaOp {
	insert: string;
}

export function isOpInsert(op: DeltaOp | null | undefined): op is DeltaOp & { insert: DeltaOp['insert'] } {
	return !!(op && 'insert' in op && op.insert !== undefined);
}

export function isOpStringInsert(op: DeltaOp | null | undefined): op is StringInsertOp {
	return isOpInsert(op) && typeof op.insert === 'string';
}

export function isOpRetain(op: DeltaOp | null | undefined): op is DeltaOp & { retain: number } {
	return !!(op && 'retain' in op && typeof op.retain === 'number');
}

export function isOpDelete(op: DeltaOp | null | undefined): op is DeltaOp & { delete: number } {
	return !!(op && 'delete' in op && typeof op.delete === 'number');
}

export function getOpLength(op: DeltaOp | null | undefined): number {
	if (!op) return 0;
	return isOpStringInsert(op) ? op.insert.length : 1;
}

export function isOpEmoji(op: DeltaOp | null | undefined): boolean {
	return !!(
		op &&
		isOpInsert(op) &&
		typeof op.insert !== 'string' &&
		'slackemoji' in (op.insert as object) &&
		(op.insert as Record<string, any>).slackemoji
	);
}

export function getEmojiOpInsertText(op: DeltaOp | null | undefined): string {
	if (!isOpEmoji(op)) return '';
	const emoji = (op!.insert as Record<string, any>).slackemoji;
	return emoji && typeof emoji === 'object' ? (emoji.text ?? '') : '';
}

export function isOpHorizontalRule(op: DeltaOp | null | undefined): boolean {
	return !!(
		op &&
		isOpInsert(op) &&
		typeof op.insert !== 'string' &&
		'slackhorizontalrule' in (op.insert as object) &&
		(op.insert as Record<string, any>).slackhorizontalrule
	);
}

export function isOpEmbed(op: DeltaOp | null | undefined): boolean {
	return isOpEmoji(op) || isOpHorizontalRule(op);
}

export function isOpMention(op: DeltaOp | null | undefined): op is StringInsertOp {
	return !!(op && isOpStringInsert(op) && op.attributes?.slackmention);
}

export function hasMentionAttribute(op: DeltaOp | null | undefined): boolean {
	return !!(op && isOpInsert(op) && op.insert && op.attributes && op.attributes.slackmention);
}

export function getMentionOpInsertText(op: DeltaOp | null | undefined): string {
	return isOpMention(op) ? op.insert : '';
}

/** a string insert that isn't a mention */
export function isOpTextItem(op: DeltaOp | null | undefined): op is StringInsertOp {
	return !!(op && isOpStringInsert(op) && !isOpMention(op));
}

export function getTextOpInsertText(op: DeltaOp | null | undefined): string {
	return isOpTextItem(op) ? op.insert : '';
}

export function isOpLink(op: DeltaOp | null | undefined): op is StringInsertOp {
	return !!(op && isOpStringInsert(op) && op.attributes?.link);
}

export function getLinkOpInsertText(op: DeltaOp | null | undefined): string {
	return isOpLink(op) ? op.insert : '';
}

/** a link whose text is its url, with or without the scheme */
export function isOpAutolink(op: DeltaOp | null | undefined): boolean {
	if (!isOpLink(op)) return false;
	const url: string = op.attributes!.link;
	const text = op.insert;
	if (text === url) return true;
	const match = url.match(/^(https?:\/\/)(.+)/);
	return !!match && `${match[1]}${text}` === url;
}

/** a link shown as its url with the middle cut to "[…]" */
export function isOpTruncatedLink(op: DeltaOp | null | undefined): boolean {
	if (!isOpLink(op)) return false;
	const parts = op.insert.split('[…]');
	if (parts.length !== 2) return false;
	const at = op.insert.indexOf('[…]');
	if (at === 0 || at === op.insert.length - 3) return false;
	const url: string = op.attributes!.link;
	return (
		parts[0] === url.substr(0, parts[0].length) && (!parts[1].length || url.substr(parts[0].length).includes(parts[1]))
	);
}

export function isOpCode(op: DeltaOp | null | undefined): boolean {
	return !!(op && isOpInsert(op) && op.insert && op.attributes?.code);
}

export function isOpCodeBlockItem(op: DeltaOp | null | undefined): boolean {
	return !!(op && !isOpDelete(op) && op.attributes?.['code-block']);
}

export function isOpBlockQuoteItem(op: DeltaOp | null | undefined): boolean {
	return !!(op && !isOpDelete(op) && op.attributes?.blockquote);
}

const listTypes = ['bullet', 'ordered', 'unchecked', 'checked'];

export function isOpListItem(op: DeltaOp | null | undefined): boolean {
	return !!(op && !isOpDelete(op) && op.attributes?.list && listTypes.includes(op.attributes.list));
}

export function doesAttributesContainBlockFormatting(attributes: OpAttributes | null | undefined): boolean {
	return !!attributes && ['code-block', 'blockquote', 'list'].some((name) => name in attributes);
}

interface TextFromOpsOptions {
	embedReplacement?: string;
	replaceLinks?: boolean;
	replaceCode?: boolean;
}

/** the plain text of ops, each embed counted as one replacement character */
export function getTextFromOps(ops: DeltaOp[] | null | undefined, options: TextFromOpsOptions = {}): string {
	if (!ops) return '';
	const replacement = options.embedReplacement || ' ';
	return ops.reduce((text, op) => {
		if (!isOpInsert(op)) return text;
		if (isOpEmbed(op)) return `${text}${replacement}`;
		if ((options.replaceLinks && isOpLink(op)) || (options.replaceCode && isOpCode(op))) {
			return `${text}${replacement.repeat(getOpLength(op))}`;
		}
		return text + op.insert;
	}, '');
}

/** text for markdown regexes, with code, embeds and (unless markdown links are present) links masked */
export function getTextForRegex(ops: DeltaOp[] | null | undefined): string {
	const replaceLinks = !getTextFromOps(ops).match(markdownLinkRegex);
	return getTextFromOps(ops, { replaceLinks, replaceCode: true, embedReplacement: '!' });
}

/** calls back with each op and the newline op that ends its line */
export function deltaForEachWithLineData(
	delta: any,
	callback: (op: DeltaOp, lineOp: StringInsertOp, line: any) => void
): void {
	delta.eachLine((line: any, attributes: OpAttributes) => {
		line.insert('\n', attributes);
		const lineOp = { insert: '\n', attributes };
		line.forEach((op: DeltaOp) => {
			callback(op, lineOp, line);
		});
	});
}

/** the op covering a document index */
export function getOpAtIndex(delta: any, index: number): { op: DeltaOp | null; opIndex: number; opLength: number } {
	let found: DeltaOp | undefined;
	let opIndex = 0;
	delta.forEach((op: DeltaOp) => {
		if (found) return;
		const end = opIndex + getOpLength(op);
		if (index >= opIndex && index < end) found = op;
		else opIndex = end;
	});
	return found ? { op: found, opIndex, opLength: getOpLength(found) } : { op: null, opIndex: -1, opLength: 0 };
}

/** inline and line formats at a document index */
export function getFormatAtIndex(delta: any, index: number): OpAttributes | null | undefined {
	if (!delta || typeof index !== 'number') return null;
	let format: OpAttributes | undefined;
	let start = 0;
	deltaForEachWithLineData(delta, (op, lineOp) => {
		if (format) return;
		const end = start + getOpLength(op);
		if (index >= start && index < end) format = { ...(op.attributes || {}), ...(lineOp.attributes || {}) };
		start = end;
	});
	return format;
}
