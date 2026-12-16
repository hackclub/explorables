import Quill from '../../vendor/quill.js';
import { type DeltaOp, deltaForEachWithLineData, isOpStringInsert } from '../deltaOps';

// biome-ignore lint: quill boundary
export const Delta: any = Quill.import('delta');
// biome-ignore lint: quill boundary
export type QuillDelta = any;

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
	BKhere: { name: 'here' }
};

export function getMentionBroadcastKeywords(): string[] {
	return [...Object.keys(BROADCAST_KEYWORDS), 'BKgroup'];
}

const VALID_UNICODE = /^(?:[a-f0-9]{4,5}-)*[a-f0-9]{4,5}$/;
export const looksLikeValidUnicode = (unicode: string) => VALID_UNICODE.test(unicode);

export const clampHeaderLevel = (level?: number) => Math.min(Math.max(level || 2, 1), 3);

export function hasTrailingNewline(delta: QuillDelta): boolean {
	if (!delta || delta.length() === 0) return false;
	const tail = delta.slice(delta.length() - 1);
	const last: DeltaOp | undefined = tail?.ops[tail.ops.length - 1];
	return isOpStringInsert(last) && last.insert === '\n';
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
