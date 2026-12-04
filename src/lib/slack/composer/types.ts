import type { Block } from '../shared/types';

/** what the composer's onsubmit receives */
export interface SlackComposerPayload {
	/** the composer's Delta ops */
	ops: any[];
	/** plain-text fallback for chat.postMessage */
	text: string;
	blocks: Block[];
}
