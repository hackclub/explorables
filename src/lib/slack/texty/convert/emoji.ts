import rawEmoji from 'emoji-datasource/emoji.json?slim';
import { parseEmojiText, SKIN_TONE_CODES } from '../../shared/emoji';
import { looksLikeValidUnicode } from './ops';

interface SlackStandardEmoji {
	name: string;
	unicode: string;
	skinVariations?: Record<string, { name: string; unicode: string }>;
}

// slack's table keeps every alias (and images without an apple glyph), unlike shared/emoji.ts
const standardEmoji = new Map<string, SlackStandardEmoji>();
const nameByUnicode = new Map<string, string>();

function skinToneKey(codes: string): string | undefined {
	const tones = codes.split('-').map((code) => SKIN_TONE_CODES[code]);
	if (tones.some((tone) => !tone)) return;
	const distinct = [...new Set(tones)];
	return distinct.length === 1 ? String(distinct[0]) : tones.join('-');
}

for (const raw of rawEmoji) {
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

export function isStandardEmoji(text: string): boolean {
	const parsed = parseEmojiText(text);
	return !!parsed?.name && standardEmoji.has(parsed.name);
}

/** slack's getStandardEmoji for emoji text: the name keeps the alias and skin tone that were typed */
export function getTypedStandardEmoji(text: string): { name: string; unicode: string } | null {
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
