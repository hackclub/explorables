import rawEmoji from 'emoji-datasource/emoji.json?slim';

// slack serves the iamcal emoji-data images, version from getEmojiVersion in slack's client
const STANDARD_EMOJI_BASE = 'https://a.slack-edge.com/production-standard-emoji-assets/16.0';

export type EmojiSize = 'small' | 'medium' | 'large' | 'xlarge';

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

/** slack skin tone numbers keyed by the modifier code point */
export const SKIN_TONE_CODES: Record<string, number> = { '1F3FB': 2, '1F3FC': 3, '1F3FD': 4, '1F3FE': 5, '1F3FF': 6 };

export const SKIN_TONE_LABELS: Record<number, string> = {
	2: 'light',
	3: 'medium-light',
	4: 'medium',
	5: 'medium-dark',
	6: 'dark'
};

const byName = new Map<string, StandardEmoji>();
const byUnicode = new Map<string, { emoji: StandardEmoji; skinTone?: number }>();
const all: StandardEmoji[] = [];

for (const raw of rawEmoji) {
	if (!raw.has_img_apple) continue;
	const emoji: StandardEmoji = {
		name: raw.short_name,
		names: raw.short_names,
		unicode: raw.unified.toLowerCase(),
		image: raw.unified.toLowerCase(),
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
				image: variation.unified.toLowerCase()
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

export function standardEmojiUrl(
	emoji: StandardEmoji,
	skinTone?: number,
	size: EmojiSize = 'medium',
	retina = typeof devicePixelRatio !== 'undefined' && devicePixelRatio > 1
): string {
	const image = (skinTone && emoji.skinVariations?.[skinTone]?.image) || emoji.image;
	return `${STANDARD_EMOJI_BASE}/apple-${size}/${image}${retina ? '@2x' : ''}.png`;
}

/** splits slack's `name::skin-tone-N` form */
export function parseEmojiName(name: string): { name: string; skinTone?: number } {
	const match = /^(.*?)::skin-tone-([2-6])$/.exec(name);
	return match ? { name: match[1], skinTone: Number(match[2]) } : { name };
}

const SKIN_TONE_SUFFIX = /::[^:]+-([2-6]-[2-6])|::[^:]+-([2-6])$/;
const parsedEmojiCache: Record<string, ParsedEmoji> = {};

export interface ParsedEmoji {
	name: string;
	/** a number for one tone, "2-4" for two */
	skinTone?: number | string;
}

/** slack's parseEmojiText: lowercases `:name::skin-tone-N:` or `name::skin-tone-N-M`, null when it isn't one emoji */
export function parseEmojiText(text: string): ParsedEmoji | null {
	if (!text) return null;
	if (parsedEmojiCache[text]) return parsedEmojiCache[text];
	const lower = text.toLowerCase().replace(/(^:|:$)/g, '');
	const match = lower.match(SKIN_TONE_SUFFIX);
	const name = lower.replace(SKIN_TONE_SUFFIX, '');
	if (!name || name.includes(':')) return null;
	const tones = match ? (match[1] ?? match[2]) : undefined;
	const skinTone = tones ? (tones.includes('-') ? tones : Number.parseInt(tones, 10)) : undefined;
	parsedEmojiCache[text] = { name, skinTone };
	return parsedEmojiCache[text];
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
