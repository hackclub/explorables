import type { Block } from '../../shared/types';
import { type ConvertDeltaToBlocksOptions, convertDeltaToBlocks } from './deltaToBlocks';
import { cleanMessageText, convertContentsToString } from './messageText';
import { Delta, type DeltaOp, type QuillDelta } from './ops';

export { type ConvertBlocksToDeltaOptions, convertBlocksToDelta, getDeltaForMessageObject } from './blocksToDelta';
export { type ConvertDeltaToBlocksOptions, convertDeltaToBlocks, createRichTextChunkElements } from './deltaToBlocks';
export { cleanMessageText, convertContentsToString } from './messageText';
export { Delta, type DeltaOp, type QuillDelta, trimDelta } from './ops';

/** `{ text, blocks }` for chat.postMessage, blocks built like Slack's send path (headers and dividers as their own blocks) */
export function getMessagePayload(
	delta: QuillDelta | { ops: DeltaOp[] },
	options: ConvertDeltaToBlocksOptions = {}
): { text: string; blocks: Block[] } {
	const quillDelta = delta instanceof Delta ? delta : new Delta(delta.ops);
	const blocks =
		convertDeltaToBlocks({
			delta: new Delta(structuredClone(quillDelta.ops)),
			options: { supportNonRichTextBlocks: true, useRichTextHeadersAndDividers: false, ...options }
		})?.blocks ?? [];
	const text = cleanMessageText(convertContentsToString({ contents: quillDelta.ops }), { isInternalMessage: false });
	return { text, blocks };
}
