import rawEmoji from 'emoji-datasource/emoji.json';

// slack serves the iamcal emoji-data images, version from getEmojiVersion in slack's client
const STANDARD_EMOJI_BASE = 'https://a.slack-edge.com/production-standard-emoji-assets/16.0';

export type EmojiSize = 'small' | 'medium' | 'large' | 'xlarge';

interface RawEmoji {
	unified: string;
	image: string;
	short_names: string[];
	short_name: string;
	sort_order: number;
	category: string;
	has_img_apple: boolean;
	skin_variations?: Record<string, { unified: string; image: string; has_img_apple: boolean }>;
}

export interface StandardEmoji {
	name: string;
	names: string[];
	/** lowercase dash-joined code points, as slack's `unicode` field */
	unicode: string;
	image: string;
	sortOrder: number;
	category: string;
	/** keyed by slack skin tone 2-6 */
	skinVariations?: Record<number, { unicode: string; image: string }>;
}

const SKIN_TONE_CODES: Record<string, number> = { '1F3FB': 2, '1F3FC': 3, '1F3FD': 4, '1F3FE': 5, '1F3FF': 6 };

const byName = new Map<string, StandardEmoji>();
const byUnicode = new Map<string, { emoji: StandardEmoji; skinTone?: number }>();
const all: StandardEmoji[] = [];

for (const raw of rawEmoji as RawEmoji[]) {
	if (!raw.has_img_apple) continue;
	const emoji: StandardEmoji = {
		name: raw.short_name,
		names: raw.short_names,
		unicode: raw.unified.toLowerCase(),
		image: raw.image.replace(/\.png$/, ''),
		sortOrder: raw.sort_order,
		category: raw.category
	};
	if (raw.skin_variations) {
		emoji.skinVariations = {};
		for (const [codes, variation] of Object.entries(raw.skin_variations)) {
			const tone = SKIN_TONE_CODES[codes];
			if (!tone) continue;
			emoji.skinVariations[tone] = {
				unicode: variation.unified.toLowerCase(),
				image: variation.image.replace(/\.png$/, '')
			};
			byUnicode.set(variation.unified.toLowerCase(), { emoji, skinTone: tone });
		}
	}
	all.push(emoji);
	for (const name of raw.short_names) byName.set(name, emoji);
	byUnicode.set(emoji.unicode, { emoji });
}
all.sort((a, b) => a.sortOrder - b.sortOrder);

export function getStandardEmoji(name: string): StandardEmoji | undefined {
	return byName.get(name);
}

/** finds an emoji by slack's `unicode` field or a native emoji string's code points */
export function getStandardEmojiByUnicode(unicode: string): { emoji: StandardEmoji; skinTone?: number } | undefined {
	const key = unicode.toLowerCase();
	return byUnicode.get(key) ?? byUnicode.get(key.replace(/-fe0f/g, ''));
}

export function unicodeOf(native: string): string {
	return [...native].map((c) => c.codePointAt(0)!.toString(16)).join('-');
}

export function nativeOf(unicode: string): string {
	return String.fromCodePoint(...unicode.split('-').map((hex) => Number.parseInt(hex, 16)));
}

export function standardEmojiUrl(emoji: StandardEmoji, skinTone?: number, size: EmojiSize = 'medium'): string {
	const image = (skinTone && emoji.skinVariations?.[skinTone]?.image) || emoji.image;
	const scale = typeof devicePixelRatio !== 'undefined' && devicePixelRatio > 1 ? '@2x' : '';
	return `${STANDARD_EMOJI_BASE}/apple-${size}/${image}${scale}.png`;
}

/** splits slack's `name::skin-tone-N` form */
export function parseEmojiName(name: string): { name: string; skinTone?: number } {
	const match = /^(.*?)::skin-tone-([2-6])$/.exec(name);
	return match ? { name: match[1], skinTone: Number(match[2]) } : { name };
}

export function searchStandardEmoji(query: string, limit = 50): StandardEmoji[] {
	const q = query.toLowerCase();
	const prefix: StandardEmoji[] = [];
	const contains: StandardEmoji[] = [];
	for (const emoji of all) {
		if (emoji.names.some((n) => n.startsWith(q))) prefix.push(emoji);
		else if (emoji.names.some((n) => n.includes(q))) contains.push(emoji);
	}
	return [...prefix, ...contains].slice(0, limit);
}

export const standardEmojiList: readonly StandardEmoji[] = all;
