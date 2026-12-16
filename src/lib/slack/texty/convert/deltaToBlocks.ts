import { parseEmojiText } from '../../shared/emoji';
import type { Block, RichTextElement, RichTextInline, TextStyle } from '../../shared/types';
import {
	type DeltaOp,
	deltaForEachWithLineData,
	getEmojiOpInsertText,
	getMentionOpIdText,
	getMentionOpLabelText,
	isOpBlockQuoteItem,
	isOpChannelMention,
	isOpCode,
	isOpCodeBlockItem,
	isOpEmoji,
	isOpHeader,
	isOpHorizontalRule,
	isOpLink,
	isOpListItem,
	isOpMention,
	isOpStringInsert,
	isOpTruncatedLink,
	isOpUnverifiedMention
} from '../deltaOps';
import { getEmojiNameFromUnicodeString, getTypedStandardEmoji, isStandardEmoji } from './emoji';
import {
	clampHeaderLevel,
	Delta,
	getMentionBroadcastKeywords,
	hasTrailingNewline,
	looksLikeValidUnicode,
	type QuillDelta,
	trimDelta
} from './ops';

export type ChunkStyle = TextStyle & { unlink?: boolean };
// biome-ignore lint: chunks carry fields beyond the shared inline types (style.unlink, tab_id)
type Chunk = RichTextInline & { style?: ChunkStyle; [key: string]: any };
// biome-ignore lint: elements are built incrementally
type Element = RichTextElement & { [key: string]: any };

const SECTION = 'rich_text_section';
const LIST = 'rich_text_list';
const PREFORMATTED = 'rich_text_preformatted';
const QUOTE = 'rich_text_quote';
const HEADER = 'rich_text_header';
const DIVIDER = 'rich_text_divider';
type ElementType = typeof SECTION | typeof LIST | typeof PREFORMATTED | typeof QUOTE | typeof HEADER | typeof DIVIDER;

const TRAILING_SPACES_BEFORE_NEWLINE = /(^|\S)( +)(\n)/gm;
const HASHTAG = /(^|\s|\{|\[|\(|>|<|\*|_|\/|"|“|‘|'|,)#([^~`!@#$%^&*()+=[\]{}\\|;:'"”’,.<>/?\s]+)/g;
export const HEX_COLOR = /^[0-9a-fA-F]{6}$/;

export interface ConvertDeltaToBlocksOptions {
	convertEmpty?: boolean;
	trimEndingWhitespace?: boolean;
	trimStartingWhitespace?: boolean;
	expandTruncatedLinks?: boolean;
	splitSectionsOnNewlines?: boolean;
	splitListsOnQuoteChanges?: boolean;
	restartNumberingOnListStyleChange?: boolean;
	/** emits `header` and `divider` blocks next to `rich_text` ones */
	supportNonRichTextBlocks?: boolean;
	/** with supportNonRichTextBlocks, keeps headers and dividers as inline rich_text_header / rich_text_divider */
	useRichTextHeadersAndDividers?: boolean;
}

interface ChunkOptions {
	stripTrailingWhitespace: boolean;
	preformattedStyle: boolean;
	expandTruncatedLinks: boolean;
	splitSectionsOnNewlines?: boolean;
	splitListsOnQuoteChanges?: boolean;
	restartNumberingOnListStyleChange?: boolean;
}

/** slack's convertDeltaToBlocks: the composer's delta to Block Kit, undefined when empty */
export function convertDeltaToBlocks({
	delta,
	options = {}
}: {
	delta: QuillDelta;
	options?: ConvertDeltaToBlocksOptions;
}): { blocks: Block[] } | undefined {
	const {
		convertEmpty = false,
		trimEndingWhitespace = false,
		trimStartingWhitespace = true,
		expandTruncatedLinks = false,
		splitSectionsOnNewlines = false,
		splitListsOnQuoteChanges = false,
		restartNumberingOnListStyleChange = false,
		supportNonRichTextBlocks = false,
		useRichTextHeadersAndDividers = false
	} = options;
	if (!delta) return;
	if (supportNonRichTextBlocks)
		return convertDeltaWithNonRichTextBlocks(delta, {
			convertEmpty,
			trimEndingWhitespace,
			trimStartingWhitespace,
			expandTruncatedLinks,
			splitSectionsOnNewlines,
			splitListsOnQuoteChanges,
			restartNumberingOnListStyleChange,
			useRichTextHeadersAndDividers
		});
	const trimmed = trimDelta({ delta, trimEnd: trimEndingWhitespace, trimStart: trimStartingWhitespace });
	if (!hasTrailingNewline(trimmed)) trimmed.insert('\n');
	if (trimmed.length() <= 1 && !convertEmpty) return;
	const chunkOptions = {
		expandTruncatedLinks,
		splitSectionsOnNewlines,
		splitListsOnQuoteChanges,
		restartNumberingOnListStyleChange
	};
	let elements: Element[] = [];
	let segment = new Delta();
	let segmentType: ElementType = SECTION;
	deltaForEachWithLineData(trimmed, (op, newlineOp) => {
		const type = getElementType(op, newlineOp);
		if (type !== segmentType) {
			elements = addDeltaToElements(elements, segmentType, segment, {
				...chunkOptions,
				stripTrailingWhitespace: false
			});
			segmentType = type;
			segment = new Delta();
		}
		if (op.insert) segment.insert(op.insert, op.attributes);
	});
	elements = addDeltaToElements(elements, segmentType, segment, { ...chunkOptions, stripTrailingWhitespace: true });
	return { blocks: [{ type: 'rich_text', elements }] };
}

function convertDeltaWithNonRichTextBlocks(
	delta: QuillDelta,
	options: Omit<ConvertDeltaToBlocksOptions, 'supportNonRichTextBlocks'>
): { blocks: Block[] } | undefined {
	const trimmed = trimDelta({
		delta,
		trimStart: options.trimStartingWhitespace,
		trimEnd: options.trimEndingWhitespace
	});
	if (!hasTrailingNewline(trimmed)) trimmed.insert('\n');
	const blocks: Block[] = [];
	let segmentOps: DeltaOp[] = [];
	let headerOps: DeltaOp[] = [];
	const flushSegment = () => {
		if (segmentOps.length === 0) return;
		const segment = new Delta(segmentOps);
		segmentOps = [];
		const converted = convertDeltaToBlocks({
			delta: segment,
			options: { ...options, trimStartingWhitespace: false, trimEndingWhitespace: false }
		});
		for (const block of converted?.blocks ?? []) if (!isEmptyRichTextBlock(block)) blocks.push(block);
	};
	deltaForEachWithLineData(trimmed, (op, newlineOp) => {
		if (isOpHorizontalRule(op)) {
			if (options.useRichTextHeadersAndDividers) segmentOps.push(op);
			else {
				flushSegment();
				blocks.push({ type: 'divider' });
			}
			return;
		}
		if (isOpHeader(newlineOp)) {
			if (options.useRichTextHeadersAndDividers) {
				segmentOps.push(op);
				return;
			}
			if (isOpStringInsert(op) && op.insert === '\n') {
				flushSegment();
				const block = headerLineToBlock(
					createRichTextChunkElements(new Delta(headerOps), {
						stripTrailingWhitespace: false,
						preformattedStyle: false,
						expandTruncatedLinks: !!options.expandTruncatedLinks
					}),
					newlineOp.attributes?.header
				);
				headerOps = [];
				if (block) blocks.push(block);
			} else headerOps.push(op);
			return;
		}
		segmentOps.push(op);
	});
	flushSegment();
	if (blocks.length !== 0 || options.convertEmpty) return { blocks };
}

function isEmptyRichTextBlock(block: Block): boolean {
	const elements = 'elements' in block ? (block.elements as Element[]) : [];
	return (elements ?? []).every((e) => e?.type === SECTION && (!e.elements || e.elements.length === 0));
}

function headerLineToBlock(elements: Chunk[], level: number | undefined): Block | null {
	const parts = elements.map((element) => {
		if (element.type === 'text') return element.text;
		if (element.type === 'emoji' && element.name) {
			const name =
				element.unicode && looksLikeValidUnicode(element.unicode)
					? getEmojiNameFromUnicodeString(element.unicode)
					: null;
			if (name) {
				const parsed = parseEmojiText(name);
				return parsed && typeof parsed.skinTone === 'string' && parsed.skinTone.includes('-')
					? `:${parsed.name}::skin-tone-${parsed.skinTone.split('-')[0]}:`
					: `:${name}:`;
			}
			return `:${element.name}:${element.skin_tone ? `:skin-tone-${element.skin_tone}:` : ''}`;
		}
		return null;
	});
	if (parts.every((part) => part !== null)) {
		const text = parts.join('');
		if (!text) return null;
		if (text.length <= 150)
			return { type: 'header', text: { type: 'plain_text', text, emoji: true }, level: clampHeaderLevel(level) };
	}
	return {
		type: 'rich_text',
		elements: [
			{
				type: SECTION,
				elements: elements.map((e) => (e.type === 'text' ? { ...e, style: { ...e.style, bold: true } } : e))
			}
		]
	};
}

function getElementType(op: DeltaOp, newlineOp: DeltaOp): ElementType {
	if (isOpHorizontalRule(op)) return DIVIDER;
	if (isOpCodeBlockItem(newlineOp)) return PREFORMATTED;
	if (isOpBlockQuoteItem(newlineOp)) return QUOTE;
	if (isOpListItem(newlineOp)) return LIST;
	if (isOpHeader(newlineOp)) return HEADER;
	return SECTION;
}

function addDeltaToElements(
	elements: Element[],
	type: ElementType,
	delta: QuillDelta,
	options: Omit<ChunkOptions, 'preformattedStyle'>
): Element[] {
	if (delta.ops.length <= 0) return elements;
	let added: Element[] = [];
	if (type === LIST) added = processDeltaAsList(delta, options);
	else if (type === PREFORMATTED) {
		const codeOps: DeltaOp[] = delta.filter(isOpCodeBlockItem);
		const hasBorder = codeOps.length > 0 && codeOps.every((op) => (op?.attributes?.border || 0) >= 1);
		added.push({
			type: PREFORMATTED,
			border: +hasBorder,
			elements: createRichTextChunkElements(delta, {
				...options,
				preformattedStyle: true,
				stripTrailingWhitespace: true
			})
		});
	} else if (type === QUOTE) {
		const borderedOps: DeltaOp[] = delta.filter(
			(op: DeltaOp) => isOpBlockQuoteItem(op) && (op.attributes?.border || 0) >= 1
		);
		if (borderedOps.length > 0)
			delta.eachLine((line: QuillDelta, attributes: Record<string, number>) => {
				added.push({
					type: QUOTE,
					...(attributes?.border ? { border: attributes.border } : {}),
					elements: createRichTextChunkElements(line, {
						...options,
						preformattedStyle: false,
						stripTrailingWhitespace: true
					})
				});
			});
		else
			added.push({
				type: QUOTE,
				elements: createRichTextChunkElements(delta, {
					...options,
					preformattedStyle: false,
					stripTrailingWhitespace: true
				})
			});
	} else if (type === HEADER) added = processDeltaAsHeader(delta);
	else if (type === DIVIDER) added = delta.ops.filter(isOpHorizontalRule).map(() => ({ type: DIVIDER }));
	else if (options.splitSectionsOnNewlines) {
		let lineCount = 0;
		delta.eachLine(() => {
			lineCount += 1;
		});
		let lineIndex = 0;
		delta.eachLine((line: QuillDelta) => {
			const isLast = (lineIndex += 1) === lineCount;
			added.push({
				type,
				elements: createRichTextChunkElements(new Delta(line), {
					...options,
					stripTrailingWhitespace: isLast && options.stripTrailingWhitespace,
					preformattedStyle: false
				})
			} as Element);
		});
		if (added.length === 0)
			added.push({
				type,
				elements: createRichTextChunkElements(delta, { ...options, preformattedStyle: false })
			} as Element);
	} else
		added.push({
			type,
			elements: createRichTextChunkElements(delta, { ...options, preformattedStyle: false })
		} as Element);
	return elements.concat(added);
}

function processDeltaAsList(
	delta: QuillDelta,
	options: Omit<ChunkOptions, 'preformattedStyle' | 'stripTrailingWhitespace'>
) {
	const lists: Element[] = [];
	let style: string | null = null;
	let indent: number | null = null;
	let border: number | null = null;
	let offsets: Record<number, number> = {};
	let items: Chunk[][] = [];
	let lastTopLevelStyle: string | null = null;
	let nestedStyles: Record<number, string | undefined> = {};
	delta.eachLine((line: QuillDelta, attributes: { list: string; indent?: number; border?: number }) => {
		if (style === null) style = attributes.list;
		if (indent === null) indent = attributes.indent || 0;
		if (border === null) border = attributes.border || 0;
		if (offsets[indent] === undefined) offsets[indent] = 0;
		const lineIndent = attributes.indent || 0;
		const quoteChanged = !!options.splitListsOnQuoteChanges && border !== (attributes.border || 0);
		const isTopLevel = lineIndent === 0;
		const restartNumbering =
			!!options.restartNumberingOnListStyleChange &&
			isTopLevel &&
			lastTopLevelStyle !== null &&
			lastTopLevelStyle !== attributes.list;
		if (isTopLevel) lastTopLevelStyle = attributes.list;
		if (style !== attributes.list || indent !== lineIndent || quoteChanged) {
			const list: Element = {
				type: LIST,
				style: (style || 'bullet') as 'bullet' | 'ordered',
				indent,
				border,
				elements: items.map((elements) => ({ type: SECTION, elements }))
			};
			if (style === 'ordered' && offsets[indent] > 0) list.offset = offsets[indent];
			lists.push(list);
			if (
				quoteChanged ||
				restartNumbering ||
				!['ordered', 'bullet', 'checked', 'unchecked'].includes(attributes.list)
			) {
				offsets = {};
				nestedStyles = {};
			} else {
				if (indent < lineIndent && attributes.list === 'ordered') offsets[lineIndent] = 0;
				if (style === 'ordered') offsets[indent] = (offsets[indent] || 0) + items.length;
				if (options.restartNumberingOnListStyleChange) {
					if (indent > 0) nestedStyles[indent] = style;
					if (indent < lineIndent) nestedStyles[lineIndent] = undefined;
					if (lineIndent > 0 && nestedStyles[lineIndent] !== undefined && nestedStyles[lineIndent] !== attributes.list)
						offsets[lineIndent] = 0;
				}
			}
			style = attributes.list;
			indent = lineIndent;
			border = attributes.border || 0;
			items = [];
		}
		items.push(
			createRichTextChunkElements(new Delta(line), {
				stripTrailingWhitespace: false,
				preformattedStyle: false,
				...options,
				expandTruncatedLinks: !!options.expandTruncatedLinks
			})
		);
	});
	const last: Element = {
		type: LIST,
		style: (style || 'bullet') as 'bullet' | 'ordered',
		indent: indent || 0,
		border: border || 0,
		elements: items.map((elements) => ({ type: SECTION, elements }))
	};
	if (style === 'ordered' && indent !== null && offsets[indent] > 0) last.offset = offsets[indent];
	lists.push(last);
	return lists;
}

function processDeltaAsHeader(delta: QuillDelta): Element[] {
	const headers: Element[] = [];
	let level: number | null = null;
	let elements: Chunk[] = [];
	let lineCount = 0;
	delta.eachLine((line: QuillDelta, attributes: { header?: number }) => {
		if (level === null) level = attributes.header ?? null;
		if (level !== attributes.header || (lineCount > 0 && attributes?.header)) {
			headers.push({ type: HEADER, level: clampHeaderLevel(level ?? undefined), elements });
			elements = [];
			level = attributes.header ?? null;
		}
		elements = createRichTextChunkElements(new Delta(line), {
			stripTrailingWhitespace: false,
			preformattedStyle: false,
			expandTruncatedLinks: false
		});
		lineCount += 1;
	});
	headers.push({ type: HEADER, level: clampHeaderLevel(level ?? undefined), elements });
	return headers;
}

/** slack's createRichTextChunkElements: one line or run of ops to inline elements */
export function createRichTextChunkElements(
	delta: QuillDelta,
	options: Pick<ChunkOptions, 'stripTrailingWhitespace' | 'preformattedStyle' | 'expandTruncatedLinks'> = {
		stripTrailingWhitespace: false,
		preformattedStyle: false,
		expandTruncatedLinks: false
	}
): Chunk[] {
	const lastOp: DeltaOp | undefined = delta.ops[delta.ops.length - 1];
	let source = delta;
	if (options.stripTrailingWhitespace && lastOp?.insert === '\n')
		source = new Delta(delta.ops.slice(0, delta.ops.length - 1));
	const chunks: Chunk[] = [];
	const pushChunk = (chunk: Chunk | Chunk[] | undefined | null) => {
		if (!chunk) return;
		const previous = chunks.length ? chunks[chunks.length - 1] : undefined;
		const first = Array.isArray(chunk) ? chunk[0] : chunk;
		if (first && first.type === 'text' && !first.style && previous && previous.type === 'text' && !previous.style)
			previous.text = `${previous.text}${first.text}`;
		else if (first) chunks.push(first);
		if (Array.isArray(chunk)) for (let i = 1; i < chunk.length; i += 1) chunks.push(chunk[i]);
	};
	source.forEach((op: DeltaOp) => {
		const { preformattedStyle } = options;
		if (isOpEmoji(op)) pushChunk(createEmojiChunkFromOp(op, preformattedStyle));
		else if (isOpMention(op) && !getMentionOpIdText(op))
			pushChunk(
				createTextChunkFromOp(op, { stripTrailingWhitespace: false, preformattedStyle, skipConversions: true })
			);
		else if (!isOpMention(op) || isOpUnverifiedMention(op)) {
			if (isOpSlug(op)) pushChunk(createSlugChunkFromOp(op, preformattedStyle, options.expandTruncatedLinks));
			else if (isOpLink(op)) pushChunk(createLinkChunkFromOp(op, preformattedStyle, options.expandTruncatedLinks));
			else
				pushChunk(
					createTextChunkFromOp(op, {
						stripTrailingWhitespace: !!(options.stripTrailingWhitespace && op === lastOp),
						preformattedStyle,
						skipConversions: false
					})
				);
		} else pushChunk(createMentionChunksFromOp(op, preformattedStyle));
	});
	return chunks;
}

function annotateChunkWithStyle(chunk: Chunk, op: DeltaOp): Chunk {
	const style: ChunkStyle = {};
	const a = op.attributes;
	if (a) {
		if (a.bold) style.bold = true;
		if (a.italic) style.italic = true;
		if (a.underline) style.underline = true;
		if (a.strike) style.strike = true;
		if (a.code) style.code = true;
		if (a.unlink && !isOpMention(op) && !isOpEmoji(op)) style.unlink = true;
	}
	return { ...chunk, ...(Object.keys(style).length ? { style } : {}) };
}

function trimEndChars(text: string, chars: string): string {
	let end = text.length;
	while (end > 0 && chars.includes(text[end - 1])) end--;
	return text.slice(0, end);
}

function createTextChunkFromOp(
	op: DeltaOp,
	options: { stripTrailingWhitespace: boolean; preformattedStyle: boolean; skipConversions: boolean }
): Chunk | Chunk[] | undefined {
	let text: string = isOpStringInsert(op) ? op.insert : '';
	if (options.stripTrailingWhitespace) text = text.trimEnd();
	if (!options.preformattedStyle) text = text.replace(TRAILING_SPACES_BEFORE_NEWLINE, '$1$3');
	if (!text) return;
	const convertColors = !options.skipConversions && !options.preformattedStyle && !op.attributes?.code;
	const chunk: Chunk = { type: 'text', text };
	const styled = options.preformattedStyle ? chunk : annotateChunkWithStyle(chunk, op);
	if (!convertColors) return styled;
	const colors: { start: number; end: number; color: string }[] = [];
	text.replace(HASHTAG, (match, prefix: string, word: string, offset: number) => {
		const hex = trimEndChars(word, '_-.…');
		if (hex.match(HEX_COLOR)) {
			const start = offset + prefix.length;
			colors.push({ start, end: start + hex.length + 1, color: `#${hex.toUpperCase()}` });
		}
		return match;
	});
	if (!colors.length) return styled;
	const parts: Chunk[] = [];
	let index = 0;
	for (const color of colors) {
		if (index < color.start) parts.push({ type: 'text', text: text.slice(index, color.start) });
		parts.push({ type: 'color', value: color.color });
		index = color.end;
	}
	if (index < text.length) parts.push({ type: 'text', text: text.slice(index) });
	return parts.map((part) => annotateChunkWithStyle(part, op));
}

function createLinkChunkFromOp(op: DeltaOp, preformattedStyle: boolean, expandTruncatedLinks: boolean): Chunk {
	const chunk: Chunk = { type: 'link', url: op.attributes?.link || '' };
	if (isOpStringInsert(op) && op.insert !== op.attributes?.link && !(expandTruncatedLinks && isOpTruncatedLink(op)))
		chunk.text = op.insert;
	return preformattedStyle ? chunk : annotateChunkWithStyle(chunk, op);
}

function isOpSlug(op: DeltaOp): boolean {
	return typeof op.insert === 'string' && !!op.attributes?.slackslug;
}

/** slack's createSlugChunkFromOp, for message and link slugs (pending slugs are links to their id) */
function createSlugChunkFromOp(op: DeltaOp, preformattedStyle: boolean, expandTruncatedLinks: boolean): Chunk {
	const slug = op.attributes!.slackslug;
	let chunk: Chunk;
	if (slug.type === 'message') {
		chunk = {
			type: 'message_mention',
			message_ts: slug.id || '',
			channel_id: slug.secondaryObjectId || '',
			text: slug.url || slug.secondaryObjectId
		};
		if (slug.url) chunk.url = slug.url;
		if (slug.authorId) chunk.author_id = slug.authorId;
		if (slug.tertiaryObjectId) chunk.thread_ts = slug.tertiaryObjectId;
	} else {
		chunk = { type: 'link', url: slug.id };
		if (slug.type === 'link' && !expandTruncatedLinks) {
			if (op.insert !== slug.id) chunk.text = op.insert as string;
			if (slug.label !== slug.id) chunk.truncated = true;
		}
	}
	return preformattedStyle ? chunk : annotateChunkWithStyle(chunk, op);
}

function createEmojiChunkFromOp(op: DeltaOp, preformattedStyle: boolean): Chunk | Chunk[] | undefined {
	if (preformattedStyle || isOpCode(op))
		return createTextChunkFromOp(
			{ insert: getEmojiOpInsertText(op) },
			{ stripTrailingWhitespace: false, preformattedStyle: false, skipConversions: true }
		);
	const text = getEmojiOpInsertText(op);
	const chunk: Chunk = { type: 'emoji', name: '' };
	if (isStandardEmoji(text)) {
		const { name = '', unicode = '' } = getTypedStandardEmoji(text) ?? {};
		chunk.name = name.split('::')[0];
		chunk.unicode = unicode;
	} else {
		const { skinTone = '', name = '' } = parseEmojiText(text) ?? {};
		chunk.name = name;
		if (skinTone) chunk.skin_tone = +skinTone;
	}
	if (chunk.name || chunk.unicode) return annotateChunkWithStyle(chunk, op);
}

function createMentionChunksFromOp(op: DeltaOp, preformattedStyle: boolean): Chunk | Chunk[] | undefined {
	if (preformattedStyle || isOpCode(op) || op.attributes?.slackmention?.privateAgentMention)
		return createTextChunkFromOp(op, {
			stripTrailingWhitespace: false,
			preformattedStyle: false,
			skipConversions: true
		});
	const id = getMentionOpIdText(op);
	const label = getMentionOpLabelText(op);
	let chunk: Chunk;
	if (getMentionBroadcastKeywords().includes(id))
		chunk = annotateChunkWithStyle({ type: 'broadcast', range: id.substr(2) as 'here' }, op);
	else if (id.charAt(0) === 'S') chunk = annotateChunkWithStyle({ type: 'usergroup', usergroup_id: id }, op);
	else if (isOpChannelMention(op)) {
		const tabId = op.attributes!.slackmention.tabId;
		chunk = annotateChunkWithStyle({ type: 'channel', channel_id: id, ...(tabId ? { tab_id: tabId } : {}) }, op);
	} else chunk = annotateChunkWithStyle({ type: 'user', user_id: id }, op);
	if (isOpStringInsert(op) && op.insert.length > label.length) {
		const parts: Chunk[] = op.insert.split(label) as unknown as Chunk[];
		if (parts.length > 1) {
			parts.shift();
			return parts.fill(chunk);
		}
		return [chunk];
	}
	const insert = isOpStringInsert(op) ? op.insert : undefined;
	return label === insert || (insert !== undefined && label.normalize('NFC') === insert.normalize('NFC'))
		? [chunk]
		: createTextChunkFromOp(op, { stripTrailingWhitespace: false, preformattedStyle: false, skipConversions: true });
}
