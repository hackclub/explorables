import { getStandardEmoji, standardEmojiUrl } from '../../shared/emoji';

/** resolves a custom emoji name to an image url; a promise shows slack's loading placeholder meanwhile */
export type CustomEmojiUrlResolver = (name: string) => string | undefined | Promise<string | undefined>;

// slack's missing emoji placeholder image
export const EMOJI_MISSING_URL = 'https://a.slack-edge.com/bv1-13-br/emoji_missing-5958ee3.png';

const TRANSPARENT_GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const SKIN_TONE_DESCRIPTIONS: Record<string, string> = {
	1: 'No skin tone',
	2: 'light skin tone',
	3: 'medium-light skin tone',
	4: 'medium skin tone',
	5: 'medium-dark skin tone',
	6: 'dark skin tone'
};

// blots have no quill instance, so resolvers are keyed by the editor root they render in
const customEmojiResolvers = new WeakMap<Element, CustomEmojiUrlResolver>();

/** sets how emoji inside one editor root (`.ql-editor`) resolve custom names */
export function setCustomEmojiUrlResolver(editorRoot: Element, resolver: CustomEmojiUrlResolver | undefined) {
	if (resolver) customEmojiResolvers.set(editorRoot, resolver);
	else customEmojiResolvers.delete(editorRoot);
}

/** parses `name`, `name::skin-tone-N` and `name::skin-tone-N-M` like slack */
export function parseEmojiText(text: string): { name: string; skinTone?: string } | null {
	const lower = text.toLowerCase().replace(/(^:|:$)/g, '');
	const toneMatch = lower.match(/::[^:]+-([2-6]-[2-6])|::[^:]+-([2-6])$/);
	const name = lower.replace(/::[^:]+-([2-6]-[2-6])|::[^:]+-([2-6])$/, '');
	if (!name || name.includes(':')) return null;
	const skinTone = toneMatch ? (toneMatch[1] ?? toneMatch[2]) : undefined;
	return { name, skinTone };
}

export function getEmojiAltText(text: string): string {
	const parsed = parseEmojiText(text);
	if (!parsed) return text;
	const phrase = `${parsed.name.replace(/_|-/g, ' ')} emoji`;
	const tone = parsed.skinTone && SKIN_TONE_DESCRIPTIONS[parsed.skinTone];
	return tone ? `${phrase} with ${tone}` : phrase;
}

/** slack proxies this url to freeze animations, here it is used as is */
export function getActualEmojiUrl(url: string): string {
	return url;
}

export function getSlackEmojiFormat(Quill: any) {
	const Embed = Quill.import('blots/embed');
	class SlackEmoji extends Embed {
		static blotName = 'slackemoji';
		static tagName = 'img';
		static create(value: { text: string } | string) {
			const text = typeof value === 'string' ? value : value.text;
			const node: HTMLImageElement = super.create(text);
			node.setAttribute('data-id', text);
			node.setAttribute('data-title', text);
			node.setAttribute('data-stringify-text', text);
			node.setAttribute('class', 'emoji');
			node.setAttribute('src', TRANSPARENT_GIF);
			node.setAttribute('alt', getEmojiAltText(text));
			const parsed = parseEmojiText(text);
			const name = parsed?.name ?? '';
			node.addEventListener('load', () => {
				const editorRoot = node.closest('.ql-editor');
				if (!editorRoot) return;
				const standard = getStandardEmoji(name);
				if (standard) {
					const tone = parsed?.skinTone && !parsed.skinTone.includes('-') ? Number(parsed.skinTone) : undefined;
					node.setAttribute(
						'style',
						`background-image: url(${getActualEmojiUrl(standardEmojiUrl(standard, tone, 'large'))});`
					);
					if (standard.skinVariations) node.setAttribute('data-has-skin-tone', '');
					return;
				}
				const custom = customEmojiResolvers.get(editorRoot)?.(name);
				if (custom instanceof Promise) {
					node.setAttribute('style', 'background-image: none;');
					node.classList.add('sk_foreground_low_solid_bg', 'rounded');
					custom.then((url) => {
						node.classList.remove('sk_foreground_low_solid_bg', 'rounded');
						node.setAttribute('style', `background-image: url(${url ? getActualEmojiUrl(url) : EMOJI_MISSING_URL});`);
					});
					return;
				}
				node.setAttribute('style', `background-image: url(${custom ? getActualEmojiUrl(custom) : EMOJI_MISSING_URL});`);
			});
			return node;
		}
		static value(domNode: HTMLElement) {
			return { text: domNode.getAttribute('data-id') };
		}
	}
	return SlackEmoji;
}
