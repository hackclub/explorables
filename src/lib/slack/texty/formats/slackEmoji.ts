import { getStandardEmoji, parseEmojiText, SKIN_TONE_LABELS, standardEmojiUrl } from '../../shared/emoji';

/** resolves a custom emoji name to an image url; a promise shows slack's loading placeholder meanwhile */
export type CustomEmojiUrlResolver = (name: string) => string | undefined | Promise<string | undefined>;

// slack's missing emoji placeholder image
export const EMOJI_MISSING_URL = 'https://a.slack-edge.com/bv1-13-br/emoji_missing-5958ee3.png';

const TRANSPARENT_GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

// blots have no quill instance, so resolvers are keyed by the editor root they render in
const customEmojiResolvers = new WeakMap<Element, CustomEmojiUrlResolver>();

/** sets how emoji inside one editor root (`.ql-editor`) resolve custom names */
export function setCustomEmojiUrlResolver(editorRoot: Element, resolver: CustomEmojiUrlResolver | undefined) {
	if (resolver) customEmojiResolvers.set(editorRoot, resolver);
	else customEmojiResolvers.delete(editorRoot);
}

export function getEmojiAltText(text: string): string {
	const parsed = parseEmojiText(text);
	if (!parsed) return text;
	const phrase = `${parsed.name.replace(/_|-/g, ' ')} emoji`;
	const tone = typeof parsed.skinTone === 'number' && SKIN_TONE_LABELS[parsed.skinTone];
	return tone ? `${phrase} with ${tone} skin tone` : phrase;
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
					const tone = typeof parsed?.skinTone === 'number' ? parsed.skinTone : undefined;
					node.setAttribute('style', `background-image: url(${standardEmojiUrl(standard, tone, 'large')});`);
					if (standard.skinVariations) node.setAttribute('data-has-skin-tone', '');
					return;
				}
				const custom = customEmojiResolvers.get(editorRoot)?.(name);
				if (custom instanceof Promise) {
					node.setAttribute('style', 'background-image: none;');
					node.classList.add('sk_foreground_low_solid_bg', 'rounded');
					custom.then((url) => {
						node.classList.remove('sk_foreground_low_solid_bg', 'rounded');
						node.setAttribute('style', `background-image: url(${url || EMOJI_MISSING_URL});`);
					});
					return;
				}
				node.setAttribute('style', `background-image: url(${custom || EMOJI_MISSING_URL});`);
			});
			return node;
		}
		static value(domNode: HTMLElement) {
			return { text: domNode.getAttribute('data-id') };
		}
	}
	return SlackEmoji;
}
