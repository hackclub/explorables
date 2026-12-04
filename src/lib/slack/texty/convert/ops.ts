import Quill from '../../vendor/quill.js';

/** quill's Delta class, from the vendored quill */
// biome-ignore lint: quill boundary
export const Delta: any = Quill.import('delta');
// biome-ignore lint: quill boundary
export type QuillDelta = any;

export interface DeltaOp {
	// biome-ignore lint: quill boundary
	insert?: any;
	delete?: number;
	retain?: number;
	// biome-ignore lint: quill boundary
	attributes?: Record<string, any>;
}

export interface SlackMentionAttribute {
	id: string;
	label: string;
	mention: boolean;
	unverified: boolean;
	tabId?: string;
	privateAgentMention?: boolean;
}

export const BROADCAST_KEYWORDS: Record<string, { name: string }> = {
	BKeveryone: { name: 'everyone' },
	BKchannel: { name: 'channel' },
	BKhere: { name: 'here' },
	'BKsf:accountteam': { name: 'account team' },
	'BKsf:dealteam': { name: 'deal team' },
	'BKassistant:einstein': { name: 'Einstein Copilot' }
};

export function getMentionBroadcastKeywords(): string[] {
	return [...Object.keys(BROADCAST_KEYWORDS), 'BKgroup'];
}

const CHANNEL_ID = /^(C|G|D|Z)[A-Z0-9]{8,}$/;
const VALID_UNICODE = /^(?:[a-f0-9]{4,5}-)*[a-f0-9]{4,5}$/;

export const looksLikeChannelId = (id: string) => !!id && CHANNEL_ID.test(id);
export const looksLikeValidUnicode = (unicode: string) => VALID_UNICODE.test(unicode);

function isEmptyObject(value: unknown): boolean {
	return !value || typeof value !== 'object' || Object.keys(value).length === 0;
}

export const isOpInsert = (op?: DeltaOp) => !!op && 'insert' in op && op.insert !== undefined;
export const isOpStringInsert = (op?: DeltaOp): op is DeltaOp & { insert: string } =>
	isOpInsert(op) && typeof op!.insert === 'string';
export const isOpDelete = (op?: DeltaOp) => !!op && 'delete' in op && typeof op.delete === 'number';

export const isOpMention = (op?: DeltaOp) => isOpStringInsert(op) && !!op.attributes?.slackmention;
export function getMentionOpIdText(op: DeltaOp): string {
	if (!isOpMention(op)) return '';
	const mention = op.attributes!.slackmention;
	return isEmptyObject(mention) ? '' : mention.id;
}
export function getMentionOpLabelText(op: DeltaOp): string {
	if (!isOpMention(op)) return '';
	const mention = op.attributes!.slackmention;
	return isEmptyObject(mention) ? '' : mention.label;
}
export const isOpChannelMention = (op: DeltaOp) => isOpMention(op) && looksLikeChannelId(getMentionOpIdText(op));
export const isOpUnverifiedMention = (op: DeltaOp) => isOpMention(op) && getMentionOpIdText(op) === 'UNVERIFIED';
export function isOpSearchGenericMention(op: DeltaOp, includeChannels = false): boolean {
	if (!isOpMention(op)) return false;
	const id = getMentionOpIdText(op);
	return !!id && (id.charAt(0) === 'L' || id.charAt(0) === 'T' || (includeChannels && looksLikeChannelId(id)));
}

export const isOpEmoji = (op?: DeltaOp) =>
	isOpInsert(op) && typeof op!.insert !== 'string' && 'slackemoji' in op!.insert && !!op!.insert.slackemoji;
export function getEmojiOpInsertText(op: DeltaOp): string {
	if (!isOpEmoji(op)) return '';
	const emoji = op.insert.slackemoji;
	return isEmptyObject(emoji) ? '' : emoji.text;
}

export const isOpHorizontalRule = (op?: DeltaOp) =>
	isOpInsert(op) &&
	typeof op!.insert !== 'string' &&
	'slackhorizontalrule' in op!.insert &&
	!!op!.insert.slackhorizontalrule;

export const isOpLink = (op?: DeltaOp) => isOpStringInsert(op) && !!op.attributes?.link;
export function isOpTruncatedLink(op: DeltaOp): boolean {
	if (!isOpLink(op)) return false;
	const parts = op.insert.split('[…]');
	if (parts.length !== 2) return false;
	const index = op.insert.indexOf('[…]');
	if (index === 0 || index === op.insert.length - 3) return false;
	const link: string = op.attributes!.link;
	return (
		parts[0] === link.substr(0, parts[0].length) &&
		(!parts[1].length || link.substr(parts[0].length).includes(parts[1]))
	);
}
export const isOpCode = (op?: DeltaOp) => isOpInsert(op) && !!op!.insert && !!op!.attributes?.code;

const LIST_TYPES = ['bullet', 'ordered', 'unchecked', 'checked'];
export const isOpCodeBlockItem = (op?: DeltaOp) => !!op && !isOpDelete(op) && !!op.attributes?.['code-block'];
export const isOpBlockQuoteItem = (op?: DeltaOp) => !!op && !isOpDelete(op) && !!op.attributes?.blockquote;
export const isOpListItem = (op?: DeltaOp) =>
	!!op && !isOpDelete(op) && !!op.attributes?.list && LIST_TYPES.includes(op.attributes.list);
export const isOpHeader = (op?: DeltaOp) => !!op && !isOpDelete(op) && !!op.attributes?.header;

export const clampHeaderLevel = (level?: number) => Math.min(Math.max(level || 2, 1), 3);

export function hasTrailingNewline(delta: QuillDelta): boolean {
	if (!delta || delta.length() === 0) return false;
	const tail = delta.slice(delta.length() - 1);
	const last: DeltaOp | undefined = tail?.ops[tail.ops.length - 1];
	return isOpStringInsert(last) && last.insert === '\n';
}

/** like delta.eachLine, but each op also gets its line's newline op */
export function deltaForEachWithLineData(
	delta: QuillDelta,
	callback: (op: DeltaOp, newlineOp: DeltaOp, line: QuillDelta) => void
) {
	delta.eachLine((line: QuillDelta, attributes: Record<string, unknown>) => {
		line.insert('\n', attributes);
		const newlineOp = { insert: '\n', attributes };
		line.forEach((op: DeltaOp) => callback(op, newlineOp, line));
	});
}

export function appendDeltaInPlace(target: QuillDelta, source: QuillDelta) {
	const ops: DeltaOp[] = source.ops;
	if (ops.length === 0) return;
	target.push(ops[0]);
	for (let i = 1; i < ops.length; i++) target.ops.push(ops[i]);
}

function attributesAreProtectedBlockFormat(
	attributes: Record<string, unknown> | undefined,
	preserveHeaderNewline: boolean
) {
	const a = attributes || {};
	return 'code-block' in a || 'blockquote' in a || 'list' in a || (preserveHeaderNewline && 'header' in a);
}

function getFormatsAtStart(delta: QuillDelta): Record<string, unknown> | undefined {
	let formats: Record<string, unknown> | undefined;
	deltaForEachWithLineData(delta, (op, newlineOp) => {
		formats ??= { ...(op.attributes || {}), ...(newlineOp.attributes || {}) };
	});
	return formats;
}

export function trimOps({
	ops,
	trimStart = true,
	trimEnd = true,
	preserveHeaderNewline = false
}: {
	ops: DeltaOp[];
	trimStart?: boolean;
	trimEnd?: boolean;
	preserveHeaderNewline?: boolean;
}): DeltaOp[] {
	if (!ops || !ops.length || (!trimStart && !trimEnd)) return ops;
	const isTrimmable = (op: DeltaOp) =>
		isOpStringInsert(op) &&
		(/^\s+$/.test(op.insert) || op.insert === '') &&
		!attributesAreProtectedBlockFormat(op.attributes, preserveHeaderNewline);
	let result: DeltaOp[] = structuredClone(ops);
	if (trimStart) {
		let start = 0;
		while (start < result.length && isTrimmable(result[start])) start++;
		result = result.slice(start);
		const first = result[0];
		if (
			isOpStringInsert(first) &&
			!attributesAreProtectedBlockFormat(getFormatsAtStart(new Delta(result)), preserveHeaderNewline)
		)
			first.insert = first.insert.replace(/^\s+/, '');
	}
	if (trimEnd) {
		let end = result.length;
		while (end > 0 && isTrimmable(result[end - 1])) end--;
		result = result.slice(0, end);
		const last = result[result.length - 1];
		if (isOpStringInsert(last) && !attributesAreProtectedBlockFormat(last.attributes, preserveHeaderNewline))
			last.insert = last.insert.replace(/\s+$/, '');
	}
	return result;
}

export function trimDelta({
	delta,
	trimStart = true,
	trimEnd = true
}: {
	delta: QuillDelta;
	trimStart?: boolean;
	trimEnd?: boolean;
}): QuillDelta {
	if (delta && (!delta.ops || delta.ops.length === 0)) return delta;
	return new Delta(trimOps({ ops: delta?.ops, trimStart, trimEnd }));
}
