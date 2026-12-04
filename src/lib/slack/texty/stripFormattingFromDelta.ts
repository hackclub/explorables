import Quill from '../vendor/quill.js';
import {
	type DeltaOp,
	deltaForEachWithLineData,
	getEmojiOpInsertText,
	getLinkOpInsertText,
	getMentionOpInsertText,
	getOpLength,
	isOpCode,
	isOpCodeBlockItem,
	isOpEmoji,
	isOpLink,
	isOpMention
} from './deltaOps';

const Delta = Quill.import('delta');

const inlineFormats = ['bold', 'italic', 'strike', 'code', 'underline', 'slackmention', 'unlink'];

interface StripFormattingOptions {
	/** turn emoji, mentions and links inside code into plain text */
	removeEmbedsFromCode?: boolean;
	stripAllInlineFormatting?: boolean;
	stripInlineFormattingFromCodeBlock?: boolean;
}

/** a change delta that strips embeds and inline formats from code (or everywhere) */
export function stripFormattingFromDelta(
	delta: any,
	{
		removeEmbedsFromCode = true,
		stripAllInlineFormatting = false,
		stripInlineFormattingFromCodeBlock = false
	}: StripFormattingOptions = {}
): any {
	if (!delta) return new Delta();
	if (
		removeEmbedsFromCode &&
		stripInlineFormattingFromCodeBlock &&
		!stripAllInlineFormatting &&
		!delta.ops.some((op: DeltaOp) => isOpCode(op) || isOpCodeBlockItem(op))
	) {
		return new Delta().retain(delta.length());
	}
	const change = new Delta();
	deltaForEachWithLineData(delta, (op, lineOp) => {
		const length = getOpLength(op);
		const inCode = isOpCode(op) || isOpCodeBlockItem(lineOp);
		if ((removeEmbedsFromCode && inCode) || stripAllInlineFormatting) {
			let attributes = { ...op.attributes };
			if (isOpCodeBlockItem(lineOp)) attributes = {};
			if (isOpEmoji(op)) {
				change.delete(1).insert(getEmojiOpInsertText(op), { ...attributes });
				return;
			}
			if (isOpMention(op)) {
				delete attributes.slackmention;
				const text = getMentionOpInsertText(op);
				change.delete(text.length).insert(text, { ...attributes });
				return;
			}
			if (isOpLink(op)) {
				delete attributes.link;
				const text = getLinkOpInsertText(op);
				change.delete(text.length).insert(text, { ...attributes });
				return;
			}
		}
		if ((isOpCodeBlockItem(lineOp) && stripInlineFormattingFromCodeBlock) || stripAllInlineFormatting) {
			const present = Object.keys(op.attributes || {}).filter((name) => !!op.attributes![name]);
			const removed: Record<string, false> = {};
			for (const name of inlineFormats) if (present.includes(name)) removed[name] = false;
			change.retain(length, removed);
			return;
		}
		if (length) change.retain(length);
	});
	return change;
}
