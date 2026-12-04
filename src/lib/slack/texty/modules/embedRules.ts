import { getStandardEmoji } from '../../shared/emoji';
import { getEmojiOpInsertText, getOpLength, isOpEmoji, isOpMention } from '../deltaOps';
import { parseEmojiText } from '../formats/slackEmoji';

const BROADCAST_KEYWORD_IDS = [
	'BKeveryone',
	'BKchannel',
	'BKhere',
	'BKsf:accountteam',
	'BKsf:dealteam',
	'BKassistant:einstein',
	'BKgroup'
];

export interface EmbedRulesOptions {
	standardEmojiOnly?: boolean;
	excludeUserGroups?: boolean;
	excludeBroadcasts?: boolean;
}

/** turns embeds a destination can't hold back into text: custom emoji, user group and broadcast mentions */
export function getEmbedRulesModule(Quill: any) {
	const Module = Quill.import('core/module');
	const Delta = Quill.import('delta');
	class EmbedRulesModule extends Module {
		declare options: EmbedRulesOptions;
		buildTextChangeDelta(contents: any) {
			const { standardEmojiOnly, excludeUserGroups, excludeBroadcasts } = this.options ?? {};
			const change = new Delta();
			let pending = 0;
			for (const op of contents.ops) {
				const length = getOpLength(op);
				const emojiName = isOpEmoji(op) ? getEmojiOpInsertText(op) : '';
				const mentionId: string = isOpMention(op) ? (op.attributes?.slackmention?.id ?? '') : '';
				if (standardEmojiOnly && emojiName && !getStandardEmoji(parseEmojiText(emojiName)?.name ?? '')) {
					change.retain(pending).delete(length);
					change.insert(emojiName, op.attributes);
					pending = 0;
				} else if (
					mentionId &&
					((excludeBroadcasts && BROADCAST_KEYWORD_IDS.includes(mentionId)) ||
						(excludeUserGroups && mentionId.startsWith('S')))
				) {
					change.retain(pending).retain(length, { slackmention: null });
					pending = 0;
				} else pending += length;
			}
			return change.ops.length ? change : undefined;
		}
	}
	return EmbedRulesModule;
}
