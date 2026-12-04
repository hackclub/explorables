import type { SlackDirectory } from '../../shared/directory';
import { messageSlugLabel } from '../slugs';
import { getEmojiNameFromUnicodeString, isStandardEmoji, nativeEmojiFromUnicode } from './emoji';
import {
	appendDeltaInPlace,
	BROADCAST_KEYWORDS,
	clampHeaderLevel,
	Delta,
	type DeltaOp,
	getMentionBroadcastKeywords,
	hasTrailingNewline,
	isOpHorizontalRule,
	isOpStringInsert,
	looksLikeValidUnicode,
	type QuillDelta,
	type SlackMentionAttribute
} from './ops';

export interface ConvertBlocksToDeltaOptions {
	directory?: SlackDirectory;
	/** ids whose mentions get `mention: true` (the viewer's user id and their usergroups) */
	highlightWords?: string[];
	/** also converts `header` and `divider` blocks; Slack's message edit uses true */
	supportNonRichTextBlocks?: boolean;
	expandTruncatedLinks?: boolean;
}

// biome-ignore lint: blocks arrive as loose JSON
type AnyBlock = { type: string; [key: string]: any };

function makeSlackmention(id: string, label: string, highlightWords: string[] = []): SlackMentionAttribute {
	const unverified = id === 'UNVERIFIED';
	return {
		id: id || '',
		label: label || '',
		mention: !unverified && shouldHighlightMention(id, highlightWords),
		unverified
	};
}

function shouldHighlightMention(id: string, highlightWords: string[]): boolean {
	if (!id) return false;
	return getMentionBroadcastKeywords().includes(id) || highlightWords.includes(id);
}

function styleToDeltaAttributes(style?: Record<string, boolean>): Record<string, unknown> {
	const attributes: Record<string, unknown> = {};
	if (style) {
		if (style.bold) attributes.bold = true;
		if (style.italic) attributes.italic = true;
		if (style.underline) attributes.underline = true;
		if (style.strike) attributes.strike = true;
		if (style.code) attributes.code = true;
		if (style.unlink) attributes.unlink = true;
	}
	return attributes;
}

function isBlockBoundary(op?: DeltaOp): boolean {
	return !op || (isOpStringInsert(op) ? op.insert.endsWith('\n') : isOpHorizontalRule(op));
}

/** Slack's convertBlocksToDelta, used to edit or quote a message */
export function convertBlocksToDelta(
	blocks: AnyBlock[] | undefined,
	options: ConvertBlocksToDeltaOptions = {}
): QuillDelta {
	const delta = new Delta();
	const context = {
		directory: options.directory,
		highlightWords: options.highlightWords ?? [],
		expand: !!options.expandTruncatedLinks
	};
	const processRichTextElements = (elements: AnyBlock[]) => {
		elements.forEach((element, index) => {
			const previous = index > 0 ? elements[index - 1] : undefined;
			const isBlockLike = ['rich_text_quote', 'rich_text_preformatted', 'rich_text_list', 'rich_text_header'].includes(
				element.type
			);
			const followsSection = element.type === 'rich_text_section' && previous?.type === 'rich_text_section';
			if (
				index > 0 &&
				(isBlockLike || followsSection) &&
				!hasTrailingNewline(delta) &&
				!isOpHorizontalRule(delta.ops[delta.ops.length - 1])
			)
				delta.insert('\n');
			const border = element?.border > 0 ? 1 : undefined;
			if (element.type === 'rich_text_section') appendDeltaInPlace(delta, convertTextChunks(element.elements, context));
			else if (element.type === 'rich_text_quote') {
				const quote = convertTextChunks(element.elements, context, { blockquote: true, border });
				appendDeltaInPlace(delta, quote);
				if (!hasTrailingNewline(quote)) delta.insert('\n', { blockquote: true, border });
			} else if (element.type === 'rich_text_preformatted') {
				appendDeltaInPlace(delta, convertTextChunks(element.elements, context, { 'code-block': true, border }));
				delta.insert('\n', { 'code-block': true, border });
			} else if (element.type === 'rich_text_list') appendDeltaInPlace(delta, convertList(element, context));
			else if (element.type === 'rich_text_header') appendDeltaInPlace(delta, convertHeader(element, context));
			else if (element.type === 'rich_text_divider') {
				if (!isBlockBoundary(delta.ops[delta.ops.length - 1])) delta.insert('\n');
				delta.insert({ slackhorizontalrule: true }, { slackhorizontalrule: true });
			}
		});
	};
	if (options.supportNonRichTextBlocks && blocks) {
		for (const block of blocks) {
			if (!block) continue;
			if (block.type === 'rich_text' || block.type === 'expanded_rich_text') {
				const elements: AnyBlock[] = block.elements ?? [];
				if (elements.length) {
					processRichTextElements(elements);
					if (!hasTrailingNewline(delta)) delta.insert('\n');
				}
			} else if (block.type === 'divider') delta.insert({ slackhorizontalrule: true }, { slackhorizontalrule: true });
			else if (block.type === 'header' && (!block.text || block.text.type === 'plain_text')) {
				const text: string = block.text?.text ?? '';
				if (text) for (const op of plainTextToContents(text, context.directory)) delta.insert(op.insert, op.attributes);
				delta.insert('\n', { header: clampHeaderLevel(block.level) });
			}
		}
	} else {
		const richText = (blocks || []).filter((b) => b?.type === 'rich_text' || b?.type === 'expanded_rich_text');
		if (!richText.length) return delta;
		processRichTextElements(richText.flatMap((b) => b.elements));
	}
	if (!hasTrailingNewline(delta)) delta.insert('\n');
	return delta;
}

interface ConvertContext {
	directory?: SlackDirectory;
	highlightWords: string[];
	expand: boolean;
}

function convertList(list: AnyBlock, context: ConvertContext): QuillDelta {
	const delta = new Delta();
	const attributes: Record<string, unknown> = {
		list:
			list.style === 'ordered'
				? 'ordered'
				: list.style === 'unchecked'
					? 'unchecked'
					: list.style === 'checked'
						? 'checked'
						: 'bullet'
	};
	if (list.indent) attributes.indent = list.indent;
	if (list.border) attributes.border = list.border;
	for (const item of list.elements ?? []) {
		appendDeltaInPlace(delta, convertTextChunks(item.elements, context, attributes));
		delta.insert('\n', attributes);
	}
	return delta;
}

function convertHeader(header: AnyBlock, context: ConvertContext): QuillDelta {
	const delta = new Delta();
	if (header.elements) {
		appendDeltaInPlace(delta, convertTextChunks(header.elements, context));
		delta.insert('\n', { header: clampHeaderLevel(header.level) });
	}
	return delta;
}

function convertTextChunks(
	elements: AnyBlock[],
	context: ConvertContext,
	blockAttributes?: Record<string, unknown>
): QuillDelta {
	const delta = new Delta();
	const { directory, highlightWords } = context;
	for (const element of elements || []) {
		const style = styleToDeltaAttributes(element.style);
		if (element.type === 'text') {
			if (blockAttributes?.list) delta.insert(element.text.replace(/\n/g, ''), style);
			else if (blockAttributes) {
				const lines: string[] = element.text.split('\n');
				lines.forEach((line, i) => {
					if (element.text) delta.insert(line, style);
					if (i < lines.length - 1) delta.insert('\n', blockAttributes);
				});
			} else delta.insert(element.text, style);
		} else if (element.type === 'user') {
			const label = `@${directory?.getUser(element.user_id)?.name ?? ''}`;
			delta.insert(label, { slackmention: makeSlackmention(element.user_id, label, highlightWords), ...style });
		} else if (element.type === 'usergroup') {
			const handle = directory?.getUsergroup?.(element.usergroup_id)?.handle;
			const label = handle ? `@${handle.replace(/^@/, '')}` : '';
			delta.insert(label, { slackmention: makeSlackmention(element.usergroup_id, label, highlightWords), ...style });
		} else if (element.type === 'channel') {
			const channel = directory?.getChannel(element.channel_id);
			const name = channel?.name ?? '';
			const label = channel?.isIm || channel?.isMpim ? name : `#${name}`;
			delta.insert(label, {
				slackmention: {
					...makeSlackmention(channel ? element.channel_id : '', label),
					...(element.tab_id ? { tabId: element.tab_id } : {})
				},
				...style
			});
		} else if (element.type === 'broadcast') {
			const id = `BK${element.range}`;
			const keyword = id === 'BKgroup' ? BROADCAST_KEYWORDS.BKchannel : BROADCAST_KEYWORDS[id];
			const label = `@${keyword?.name ?? ''}`;
			delta.insert(label, { slackmention: makeSlackmention(id, label, highlightWords), ...style });
		} else if (element.type === 'emoji') {
			let text = `:${element.name}:`;
			if (element.skin_tone) text += `:skin-tone-${element.skin_tone}:`;
			const insertEmoji = (emojiText: string) => delta.insert({ slackemoji: { text: emojiText } }, style);
			if (element.unicode && looksLikeValidUnicode(element.unicode)) {
				const name = getEmojiNameFromUnicodeString(element.unicode);
				if (name) insertEmoji(`:${name}:`);
				else delta.insert(nativeEmojiFromUnicode(element.unicode) || '', style);
			} else insertEmoji(text);
		} else if (element.type === 'message_mention') {
			const channel = directory?.getChannel(element.channel_id);
			const author = element.author_id ? directory?.getUser(element.author_id) : undefined;
			const slackslug = {
				id: element.message_ts,
				label: messageSlugLabel(channel, author),
				type: 'message',
				url: element.url,
				authorId: element.author_id,
				secondaryObjectId: element.channel_id,
				tertiaryObjectId: element.thread_ts
			};
			delta.insert(slackslug.label, { ...style, slackslug });
		} else if (element.type === 'link') {
			const truncated = element.truncated === true;
			const inCode = style.code || blockAttributes?.['code-block'];
			if (truncated && element.text && !context.expand && !inCode)
				delta.insert(element.text, {
					...style,
					slackslug: { id: element.url, url: element.url, label: element.text, type: 'link' }
				});
			else {
				if (!inCode) style.link = element.url;
				delta.insert(context.expand && truncated ? element.url : element.text || element.url, style);
			}
		} else if (element.type === 'color') delta.insert(element.value, style);
	}
	return delta;
}

const FORMAT_MENTION = /<[@#]((?:U|W|S|C|G|Z)[A-Z0-9]{8,})\|([@#].*?)>/g;
const EMOJI_TEXT = /:([a-z0-9_+'-]+):(?::skin-tone-[2-6]:)?/g;

function unescapeHtml(text: string): string {
	return text.replace(
		/&(amp|lt|gt|quot|#39);/g,
		(m, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e as string] ?? m
	);
}

/** a subset of Slack's convertContentsStringToContents, enough for header block text */
function plainTextToContents(text: string, directory?: SlackDirectory): DeltaOp[] {
	const replacements: { index: number; length: number; op: DeltaOp }[] = [];
	text.replace(FORMAT_MENTION, (match, id: string, label: string, index: number) => {
		replacements.push({
			index,
			length: match.length,
			op: { insert: unescapeHtml(label), attributes: { slackmention: makeSlackmention(id, unescapeHtml(label)) } }
		});
		return match;
	});
	text.replace(EMOJI_TEXT, (match, name: string, index: number) => {
		if (isStandardEmoji(`:${name}:`) || directory?.getCustomEmoji(name))
			replacements.push({ index, length: match.length, op: { insert: { slackemoji: { text: match } } } });
		return match;
	});
	replacements.sort((a, b) => a.index - b.index);
	const ops: DeltaOp[] = [];
	let position = 0;
	for (const r of replacements) {
		if (r.index < position) continue;
		const before = text.substring(position, r.index);
		if (before.length) ops.push({ insert: unescapeHtml(before) });
		ops.push(r.op);
		position = r.index + r.length;
	}
	const rest = text.substring(position);
	if (rest.length) ops.push({ insert: unescapeHtml(rest) });
	return ops;
}

/** Slack's getDeltaForMessageObject (portable content composer on): what the edit box starts with */
export function getDeltaForMessageObject(
	message: { blocks?: AnyBlock[]; text?: string } | undefined,
	options: Omit<ConvertBlocksToDeltaOptions, 'supportNonRichTextBlocks'> = {}
): QuillDelta {
	if (!message) return new Delta();
	const blocks = (message.blocks ?? []).filter((b) => b.type !== 'context');
	if (blocks.length > 0) return convertBlocksToDelta(blocks, { ...options, supportNonRichTextBlocks: true });
	return new Delta([{ insert: unescapeHtml(message.text || '') }]);
}
