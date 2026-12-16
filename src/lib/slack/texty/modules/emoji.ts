import { getStandardEmoji, getStandardEmojiByUnicode, unicodeOf } from '../../shared/emoji';
import {
	type DeltaOp,
	getDeltaSubStr,
	getOpLength,
	isOpEmoji,
	isOpInsert,
	isOpStringInsert,
	isOpUnsluggedText
} from '../deltaOps';

/** slack's emoticon table */
export const EMOTICONS: Record<string, string> = {
	':o)': 'monkey_face',
	'</3': 'broken_heart',
	'=)': 'smiley',
	'=-)': 'smiley',
	':D': 'smile',
	':-D': 'smile',
	':>': 'laughing',
	':->': 'laughing',
	';)': 'wink',
	';-)': 'wink',
	'8)': 'sunglasses',
	':|': 'neutral_face',
	':-|': 'neutral_face',
	':\\': 'confused',
	':-\\': 'confused',
	':/': 'confused',
	':-/': 'confused',
	':*': 'kissing_heart',
	':-*': 'kissing_heart',
	':p': 'stuck_out_tongue',
	':-p': 'stuck_out_tongue',
	':P': 'stuck_out_tongue',
	':-P': 'stuck_out_tongue',
	':b': 'stuck_out_tongue',
	':-b': 'stuck_out_tongue',
	';p': 'stuck_out_tongue_winking_eye',
	';-p': 'stuck_out_tongue_winking_eye',
	';b': 'stuck_out_tongue_winking_eye',
	';-b': 'stuck_out_tongue_winking_eye',
	';P': 'stuck_out_tongue_winking_eye',
	';-P': 'stuck_out_tongue_winking_eye',
	'):': 'disappointed',
	':(': 'disappointed',
	':-(': 'disappointed',
	'>:(': 'angry',
	'>:-(': 'angry',
	":'(": 'cry',
	'D:': 'anguished',
	':o': 'open_mouth',
	':-o': 'open_mouth',
	':O': 'open_mouth',
	':-O': 'open_mouth',
	':)': 'slightly_smiling_face',
	'(:': 'slightly_smiling_face',
	':-)': 'slightly_smiling_face',
	'<3': 'heart'
};

const EMOTICON_RX = new RegExp(
	`(^|\\s)(${Object.keys(EMOTICONS)
		.map((e) => e.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&'))
		.join('|')})(?=$|[\\s|\\?\\.,!])`,
	'g'
);
const SKIN_TONE_RX = /^(:skin-tone-([2-6])(?:-([2-6]))?:)$/;
const SINGLE_SKIN_TONE_RX = /^(:skin-tone-([2-6]):)$/;
/** slack's emoji name pattern */
export const EMOJI_NAME_SOURCE =
	":[a-zA-Z0-9\xe0\xe1\xe2\xe4\xe3\xe8\xe9\xea\xeb\xed\xee\xef\xf3\xf6\xf4\xf5\u0153\xfa\xf9\xfb\xfc\xff\xe7\xdf\xf1\xc0\xc1\xc2\xc4\xc3\xc8\xc9\xca\xcb\xcd\xce\xcf\xd3\xd6\xd4\xd5\u0152\xda\xd9\xdb\xdc\u0178\xc7\xd1\u1100-\u11FF\uA960-\uA97F\uAC00-\uD7A3\uD7B0-\uD7FF\u3139-\u318F\u3041-\u3096\u30A0-\u30FF\uFF61-\uFF9F\u3400-\u4DB5\u4E00-\u9FCB\uF900-\uFA6A\u2E80-\u2FD5\uFF41-\uFF5A\uFF10-\uFF19-_+'\uFF3F\uFF0B\u30FC\u3005]+:(:skin-tone-[2-6](?:-[2-6])?:)?";
const NATIVE_EMOJI_RX =
	/\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*|\p{Regional_Indicator}{2}/gu;
const LEADING_EMOJI_CHAR =
	/(\u00a9|\u00ae|[\u2000-\u3300]|\ud83c[\ud000-\udfff]|\ud83d[\ud000-\udfff]|\ud83e[\ud000-\udfff])/i;

const nameOf = (text: string) => text.replace(/^:/, '').split(':')[0];
const supportsSkinTone = (name: string) => !!getStandardEmoji(name)?.skinVariations;

export function generateNextSkinTone(text: string, name: string): string {
	if (name.length !== text.length - 2) {
		const match = text.substr(name.length + 2).match(SINGLE_SKIN_TONE_RX);
		return match && match[2] !== '6' ? `:skin-tone-${Number.parseInt(match[2], 10) + 1}:` : '';
	}
	return ':skin-tone-2:';
}

/** slack's jumbomoji test: only emoji (at most 23) and whitespace */
export function isEmojiOnly(contents: any): boolean {
	if (contents.length() <= 1) return false;
	const last = contents.ops.length - 1;
	let count = 0;
	return contents.ops.every((op: DeltaOp, index: number) => {
		if (isOpEmoji(op)) return (count += 1) <= 23;
		if (isOpUnsluggedText(op))
			return !/\S/.test(op.insert) || (count > 0 && index === last && /^\s*:\S*\n$/.test(op.insert));
		return false;
	});
}

export interface EmojiReplacementOptions {
	inlineEmojiIsEnabled: boolean;
	replaceNativeEmoji: boolean;
	/** whether `name` is a known emoji, standard or custom */
	isEmojiName(name: string): boolean;
}

/** turns typed `:name:` text, and native emoji when enabled, into slackemoji embeds */
export function buildEmojiReplacementDelta(contents: any, options: EmojiReplacementOptions, Delta: any): any {
	const changes = new Delta();
	if (!options.inlineEmojiIsEnabled) return changes;
	let position = 0;
	let consumed = 0;
	let previous: DeltaOp | null = null;
	contents.forEach((op: DeltaOp, _i: number) => {
		const length = getOpLength(op);
		if (!isOpUnsluggedText(op) || op.attributes?.link || op.attributes?.code || op.attributes?.['code-block']) {
			position += length;
			previous = op;
			return;
		}
		const text: string = op.insert;
		const found: { match: string; index: number; matchLength: number; native?: boolean }[] = [];
		text.replace(new RegExp(EMOJI_NAME_SOURCE, 'g'), (match: string, _tone: string, index: number) => {
			const name = nameOf(match);
			if (!options.isEmojiName(name)) return match;
			if (/^:[0-9]+:$/.test(match) && /(^|\s)[0-9]+$/.test(text.substring(0, index))) return match;
			found.push({ match, index, matchLength: match.length });
			return match;
		});
		if (options.replaceNativeEmoji) {
			for (const m of text.matchAll(NATIVE_EMOJI_RX)) {
				const index = m.index ?? 0;
				if (
					index > 0 &&
					(text.charAt(index - 1) === '\u200D' ||
						(LEADING_EMOJI_CHAR.test(text.charAt(index - 1)) && /^[\u{1F3FB}-\u{1F3FF}]/u.test(m[0])))
				)
					continue;
				const hit = getStandardEmojiByUnicode(unicodeOf(m[0]));
				if (!hit) continue;
				const tone = hit.skinTone ? `:skin-tone-${hit.skinTone}:` : '';
				found.push({ match: `:${hit.emoji.name}:${tone}`, index, matchLength: m[0].length, native: true });
			}
		}
		found.sort((a, b) => a.index - b.index);
		let lastIndex = 0;
		let lastLength = 0;
		found.forEach((hit, n) => {
			let merged = false;
			let match = hit.match;
			let retain = n === 0 ? position + hit.index - consumed : hit.index - lastIndex - lastLength;
			let deleteLength = hit.matchLength;
			const tone = match.match(SKIN_TONE_RX);
			if (!hit.native && n === 0 && hit.index === 0 && tone && previous && isOpEmoji(previous)) {
				const name = nameOf(previous.insert.slackemoji.text);
				if (supportsSkinTone(name)) {
					retain -= 1;
					deleteLength += 1;
					match = `:${name}:${match}`;
					merged = true;
				}
			}
			lastIndex = hit.index;
			lastLength = hit.matchLength;
			consumed = position + lastIndex + lastLength;
			if (merged || !tone) {
				if (retain) changes.retain(retain);
				changes.delete(deleteLength).insert({ slackemoji: { text: match } }, op.attributes);
			}
		});
		position += length;
		previous = op;
	});
	return changes;
}

/** slack's `slackemoji` module: emoticons on space, skin tone cycling on click, `:name:` conversion */
export function getSlackEmojiModule(QuillClass: any) {
	const Module = QuillClass.import('core/module');
	const Parchment = QuillClass.import('parchment');
	const Delta = QuillClass.import('delta');
	return class SlackEmoji extends Module {
		declare quill: any;
		declare options: any;
		isInComposition = false;

		constructor(quill: any, options: any) {
			super(quill, {
				inlineEmojiIsEnabled: () => true,
				convertEmoticonsIsEnabled: () => false,
				replaceNativeEmoji: true,
				isEmojiName: (name: string) => !!getStandardEmoji(name),
				...options
			});
			this.onSpace = this.onSpace.bind(this);
			this.onEnter = this.onEnter.bind(this);
			this.onEmojiClick = this.onEmojiClick.bind(this);
			this.onCompositionStart = this.onCompositionStart.bind(this);
			this.onCompositionEnd = this.onCompositionEnd.bind(this);
			this.listen();
		}

		unload() {
			this.quill.root.removeEventListener('click', this.onEmojiClick);
			this.quill.root.removeEventListener('compositionstart', this.onCompositionStart);
			this.quill.root.removeEventListener('compositionend', this.onCompositionEnd);
		}

		listen() {
			this.quill.keyboard.addBinding(
				{ key: ' ', shiftKey: null, collapsed: true, format: { link: false, code: false, 'code-block': false } },
				this.onSpace
			);
			this.quill.root.addEventListener('click', this.onEmojiClick, false);
			this.quill.root.addEventListener('compositionstart', this.onCompositionStart);
			this.quill.root.addEventListener('compositionend', this.onCompositionEnd);
		}

		onCompositionStart() {
			this.isInComposition = true;
		}

		onCompositionEnd() {
			this.isInComposition = false;
		}

		maybeConvertEmoticonFromKeyboardBinding(range: any, context: any, suffix?: string) {
			if (this.isInComposition || !this.options.convertEmoticonsIsEnabled()) return false;
			const prefix: string = context.prefix;
			if (!prefix) return false;
			let end = -1;
			let emoticon = '';
			prefix.replace(EMOTICON_RX, (_m: string, space: string, found: string, index: number) => {
				end = index + space.length;
				emoticon = found;
				return _m;
			});
			const index = range.index - prefix.length + end;
			if (!EMOTICONS[emoticon] || context.format?.link || context.format?.code || context.format?.['code-block'])
				return false;
			if (emoticon === '8)' && index > 3 && this.quill.getText(index - 1, 1) === '\n') {
				const before = this.quill.getText(0, index - 1);
				if (before.substr(before.lastIndexOf('\n') + 1, 2) === '7)') return false;
			}
			if (index > 0) {
				const previous = this.quill.getContents(index - 1, 1).ops[0];
				if (!((isOpStringInsert(previous) && /\s/.test(previous.insert)) || isOpEmoji(previous))) return false;
			}
			this.quill.deleteText(index, emoticon.length);
			this.quill.insertEmbed(index, 'slackemoji', { text: `:${EMOTICONS[emoticon]}:` });
			const cursor = range.index + (suffix ? suffix.length : 0) - emoticon.length + 1;
			if (suffix) this.quill.insertText(cursor - 1, suffix);
			this.quill.setSelection(cursor);
			return true;
		}

		onEnter(_event: any, { range, context }: { range: any; context: any }) {
			this.maybeConvertEmoticonFromKeyboardBinding(range, context);
			return false;
		}

		onSpace(range: any, context: any) {
			return !this.maybeConvertEmoticonFromKeyboardBinding(range, context, ' ');
		}

		onEmojiClick(event: MouseEvent) {
			if (!this.quill.isEnabled()) return true;
			const target = event.target as HTMLElement | null;
			if (!(target?.classList.contains('emoji') && target.hasAttribute('data-has-skin-tone'))) return true;
			const index = Parchment.find(target).offset(this.quill.scroll);
			const op = this.quill.getContents(index, 1).ops[0];
			if (!isOpEmoji(op)) return true;
			const text: string = op.insert.slackemoji.text;
			const name = nameOf(text);
			if (!supportsSkinTone(name)) return true;
			this.quill.updateContents(
				new Delta()
					.retain(index)
					.delete(1)
					.insert({ slackemoji: { text: `:${name}:${generateNextSkinTone(text, name)}` } })
			);
			return true;
		}

		toggleJumbomoji(contents: any) {
			if (!this.options.isJumbomojiEnabled || !this.options.updateJumbomojiClass) return;
			this.options.updateJumbomojiClass(this.options.isJumbomojiEnabled() && isEmojiOnly(contents));
		}

		buildTextChangeDelta(contents: any) {
			return buildEmojiReplacementDelta(
				contents,
				{
					inlineEmojiIsEnabled: this.options.inlineEmojiIsEnabled(),
					replaceNativeEmoji: !!this.options.replaceNativeEmoji,
					isEmojiName: this.options.isEmojiName
				},
				Delta
			);
		}

		afterTextChangeQueue(contents: any) {
			this.toggleJumbomoji(contents);
		}
	};
}

export { getDeltaSubStr, isOpInsert };
