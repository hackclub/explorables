import rawEmoji from 'emoji-datasource/emoji.json';
import { looksLikeValidUnicode } from './ops';

interface RawEmoji {
	unified: string;
	short_names: string[];
	short_name: string;
	skin_variations?: Record<string, { unified: string }>;
}

interface SlackStandardEmoji {
	name: string;
	unicode: string;
	skinVariations?: Record<string, { name: string; unicode: string }>;
}

const SKIN_TONE_CODES: Record<string, number> = { '1F3FB': 2, '1F3FC': 3, '1F3FD': 4, '1F3FE': 5, '1F3FF': 6 };

// slack's table keeps every alias (and images without an apple glyph), unlike shared/emoji.ts
const standardEmoji = new Map<string, SlackStandardEmoji>();
const nameByUnicode = new Map<string, string>();

function skinToneKey(codes: string): string | undefined {
	const tones = codes.split('-').map((code) => SKIN_TONE_CODES[code]);
	if (tones.some((tone) => !tone)) return;
	const distinct = [...new Set(tones)];
	return distinct.length === 1 ? String(distinct[0]) : tones.join('-');
}

for (const raw of rawEmoji as unknown as RawEmoji[]) {
	const unicode = raw.unified.toLowerCase();
	if (!nameByUnicode.has(unicode)) nameByUnicode.set(unicode, raw.short_name);
	const variations: [string, string][] = [];
	for (const [codes, variation] of Object.entries(raw.skin_variations ?? {})) {
		const tone = skinToneKey(codes);
		if (!tone) continue;
		const variationUnicode = variation.unified.toLowerCase();
		variations.push([tone, variationUnicode]);
		if (!nameByUnicode.has(variationUnicode))
			nameByUnicode.set(variationUnicode, `${raw.short_name}::skin-tone-${tone}`);
	}
	for (const name of raw.short_names) {
		const emoji: SlackStandardEmoji = { name, unicode };
		if (variations.length)
			emoji.skinVariations = Object.fromEntries(
				variations.map(([tone, u]) => [tone, { name: `${name}::skin-tone-${tone}`, unicode: u }])
			);
		standardEmoji.set(name, emoji);
	}
}

const SKIN_TONE_SUFFIX = /::[^:]+-([2-6]-[2-6])|::[^:]+-([2-6])$/;
const parsedEmojiCache: Record<string, ParsedEmoji> = {};

export interface ParsedEmoji {
	name: string;
	/** a number for one tone, "2-4" for two */
	skinTone?: number | string;
}

/** parses `:name::skin-tone-N:` emoji text */
export function parseEmojiText(text: string): ParsedEmoji | null {
	if (!text) return null;
	if (parsedEmojiCache[text]) return parsedEmojiCache[text];
	const lower = text.toLowerCase().replace(/(^:|:$)/g, '');
	const match = lower.match(SKIN_TONE_SUFFIX);
	const name = lower.replace(SKIN_TONE_SUFFIX, '');
	if (!name || name.includes(':')) return null;
	let tones = '';
	if (match) {
		tones = match[1] ?? match[2] ?? '';
		for (const part of tones.split('-')) {
			const tone = Number.parseInt(part, 10);
			if (tone < 2 || tone > 6) return null;
		}
	}
	const skinTone = tones ? (tones.includes('-') ? tones : Number.parseInt(tones, 10)) : undefined;
	parsedEmojiCache[text] = { name, skinTone };
	return parsedEmojiCache[text];
}

export function isStandardEmoji(text: string): boolean {
	const parsed = parseEmojiText(text);
	return !!parsed?.name && standardEmoji.has(parsed.name);
}

/** slack's getStandardEmoji: the name keeps the alias and skin tone that were typed */
export function getStandardEmoji(text: string): { name: string; unicode: string } | null {
	const parsed = parseEmojiText(text);
	if (!parsed?.name) return null;
	const emoji = standardEmoji.get(parsed.name);
	if (!emoji) return null;
	if (parsed.skinTone && emoji.skinVariations?.[`${parsed.skinTone}`])
		return emoji.skinVariations[`${parsed.skinTone}`];
	return emoji;
}

/** slack's getEmojiNameFromUnicodeString, e.g. `1f44d-1f3fc` to `+1::skin-tone-3` */
export function getEmojiNameFromUnicodeString(unicode: string): string | null {
	if (!unicode || !looksLikeValidUnicode(unicode)) return null;
	return nameByUnicode.get(unicode) ?? null;
}

export function nativeEmojiFromUnicode(unicode: string): string | undefined {
	if (!looksLikeValidUnicode(unicode)) return;
	return unicode
		.split('-')
		.map((hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
		.join('');
}
