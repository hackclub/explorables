/** slack's link detection, simplified and free of Quill */

export interface LinkMatch {
	type: 'url' | 'email' | 'phone';
	offset: number;
	text: string;
	url: string;
}

export interface DetectLinksOptions {
	input: string;
	ignorePhoneMatches?: boolean;
	ignoreEmailMatches?: boolean;
	ignoreLinksWithoutHttp?: boolean;
	ignoreUnbalancedParentheses?: boolean;
}

export interface TextOp {
	insert?: unknown;
	attributes?: Record<string, unknown>;
	retain?: number;
	delete?: number;
}

const commonTlds = [
	'app',
	'biz',
	'chat',
	'co',
	'com',
	'dev',
	'edu',
	'gov',
	'info',
	'int',
	'io',
	'ly',
	'mil',
	'net',
	'org',
	'ai',
	'ca',
	'ch',
	'cn',
	'de',
	'es',
	'eu',
	'fr',
	'in',
	'it',
	'jp',
	'me',
	'nl',
	'ru',
	'se',
	'sh',
	'so',
	'tv',
	'uk',
	'us'
];
const urlTrailingPunctuation = /[.,;:?!\])*_~>'"]+$/;
const urlPattern = new RegExp(
	String.raw`(?:\b[A-Za-z][-.+A-Za-z0-9]{0,63}:\/\/[^\s<>"]+|\bwww\.[^\s<>"]+|\b(?:[A-Za-z0-9](?:[-A-Za-z0-9]{0,61}[A-Za-z0-9])?\.)+(?:${commonTlds.join('|')})\b(?:[/?#][^\s<>"]*)?)`,
	'gi'
);
const emailPattern = /(?:\b|_)([A-Z0-9][A-Z0-9._%+-]{0,69})@(?:([A-Z0-9-]{1,63})\.){1,125}([A-Z]{2,63})(\b|_)/gi;
const phonePattern = /(?:(\+)?\d{1,3}[-\x20.]?)?\(?\d{3}\)?[-\x20.]?\d{3}[-\x20.]?\d{4}/g;
const blockedSchemes = ['mailto', 'javascript', 'vbscript'];

/** truncates a url at its first unbalanced closing paren */
export function ignoreUnbalancedParentheses(text = ''): string {
	let opened = 0;
	let closed = 0;
	let end = 0;
	for (const char of text) {
		if (char === '(') opened += 1;
		if (char === ')') closed += 1;
		if (closed > opened) break;
		end += char.length;
	}
	return text.slice(0, end);
}

function hasUnbalancedClosingBracket(text: string): boolean {
	const close = text.slice(-1);
	const open = ({ ')': '(', '}': '{', ']': '[' } as Record<string, string>)[close];
	if (!open) return false;
	let opens = 0;
	let closes = 0;
	for (const char of text) {
		if (char === open) opens += 1;
		if (char === close) closes += 1;
	}
	return opens === closes - 1;
}

export function detectUrls(
	input: string,
	{ ignoreLinksWithoutHttp = false, ignoreUnbalancedParentheses: ignoreParens = false } = {}
): LinkMatch[] {
	const matches: LinkMatch[] = [];
	for (const match of input.matchAll(urlPattern)) {
		let text = match[0];
		const offset = match.index ?? 0;
		const before = offset > 0 ? input.charAt(offset - 1) : '';
		if (before === '@' || before === '/') continue;
		const scheme = text.match(/^([A-Za-z][-.+A-Za-z0-9]*):\/\//);
		if (ignoreLinksWithoutHttp && !scheme) continue;
		if (scheme && blockedSchemes.includes(scheme[1].toLowerCase())) continue;
		if (input.charAt(offset + text.length) === '@') continue;
		if (ignoreParens) text = ignoreUnbalancedParentheses(text) || text;
		for (;;) {
			const trimmed = text.replace(urlTrailingPunctuation, (tail) => {
				let kept = '';
				for (const char of tail) {
					if (
						')]}'.includes(char) &&
						!hasUnbalancedClosingBracket(text.slice(0, text.length - tail.length) + kept + char)
					)
						kept += char;
					else break;
				}
				return kept;
			});
			if (trimmed === text) break;
			text = trimmed;
		}
		if (!text.includes('.') && !scheme) continue;
		matches.push({ type: 'url', offset, text, url: scheme ? text : `http://${text}` });
	}
	return matches;
}

export function detectEmails(input: string): LinkMatch[] {
	const matches: LinkMatch[] = [];
	for (const match of input.matchAll(emailPattern)) {
		let text = match[0];
		if (match[4]) text = text.slice(0, text.length - match[4].length);
		let offset = match.index ?? 0;
		if (text.startsWith('_')) {
			text = text.slice(1);
			offset += 1;
		}
		if (text.length > 254 || (offset > 0 && input.charAt(offset - 1) === '@')) continue;
		if (text.startsWith('git@') && input.charAt(offset + text.length) === ':') continue;
		matches.push({ type: 'email', offset, text, url: `mailto:${text}` });
	}
	return matches;
}

export function getTelUrlForPhoneNumber(number: string): string {
	return `tel:${number.startsWith('+') ? '+' : ''}${number.replace(/\D/g, '')}`;
}

export function isPhoneNumberLabelOfTelUrl(label: string, url: string): boolean {
	return /^\+?[\d\s().-]+$/.test(label) && /\d/.test(label) && url === getTelUrlForPhoneNumber(label);
}

export function detectPhoneNumbers(input: string): LinkMatch[] {
	const matches: LinkMatch[] = [];
	for (const match of input.matchAll(phonePattern)) {
		let text = match[0];
		let offset = match.index ?? 0;
		if (/^\d+$/.test(text) || /^\d{1,3}[-\x20.]\d{10}$/.test(text)) continue;
		if (text.charAt(0) === '(' && !text.includes(')')) {
			offset += 1;
			text = text.slice(1);
		}
		const before = input.charAt(offset - 1);
		const after = input.charAt(offset + text.length);
		const okBefore = offset === 0 || [' ', '　', '\n', '(', '[', '{', "'", '"'].includes(before);
		const okAfter =
			offset + text.length === input.length ||
			[' ', '　', '\n', '.', ')', ']', '}', "'", '"', ':', '?', '!', ';', ','].includes(after);
		if (okBefore && okAfter) matches.push({ type: 'phone', offset, text, url: getTelUrlForPhoneNumber(match[0]) });
	}
	return matches;
}

function mergeMatches(first: LinkMatch[], second: LinkMatch[]): LinkMatch[] {
	const spans = first.map((m) => ({ start: m.offset, end: m.offset + m.text.length }));
	return first.concat(
		second.filter((m) => {
			const start = m.offset;
			const end = m.offset + m.text.length;
			return !spans.some((s) => start < s.end && end > s.start);
		})
	);
}

/** Slack's `detectLinks`: urls, then emails and phone numbers that don't overlap them, sorted by offset */
export function detectLinks({
	input,
	ignorePhoneMatches,
	ignoreEmailMatches,
	ignoreLinksWithoutHttp,
	ignoreUnbalancedParentheses: ignoreParens
}: DetectLinksOptions): LinkMatch[] {
	if (!input) return [];
	let matches = detectUrls(input, {
		ignoreLinksWithoutHttp: !!ignoreLinksWithoutHttp,
		ignoreUnbalancedParentheses: !!ignoreParens
	});
	if (!ignoreEmailMatches) matches = mergeMatches(matches, detectEmails(input));
	if (!ignorePhoneMatches) matches = mergeMatches(matches, detectPhoneNumbers(input));
	return matches.sort((a, b) => a.offset - b.offset);
}

export function isOpLink(op: TextOp | undefined): op is TextOp & { insert: string; attributes: { link: string } } {
	return !!op && typeof op.insert === 'string' && typeof op.attributes?.link === 'string' && !!op.attributes.link;
}

/** a link whose text is its own address, with or without the http(s) scheme */
export function isOpAutolink(op: TextOp | undefined): boolean {
	if (!isOpLink(op)) return false;
	const { link } = op.attributes;
	if (op.insert === link) return true;
	const match = link.match(/^(https?:\/\/)(.+)/);
	return !!match && `${match[1]}${op.insert}` === link;
}

function attributesEqual(a?: Record<string, unknown>, b?: Record<string, unknown>): boolean {
	return JSON.stringify(a ?? {}) === JSON.stringify(b ?? {});
}

function pushText(ops: TextOp[], insert: string, attributes?: Record<string, unknown>) {
	if (!insert) return;
	const attrs = attributes && Object.keys(attributes).length ? attributes : undefined;
	const last = ops[ops.length - 1];
	if (last && typeof last.insert === 'string' && attributesEqual(last.attributes, attrs)) last.insert += insert;
	else ops.push(attrs ? { insert, attributes: attrs } : { insert });
}

/** Slack's `linkifyDeltaText` on plain ops: adds `link` to detected urls in unlinked text outside code blocks */
export function linkifyOps(ops: TextOp[], { ignoreExistingLinks = false } = {}): TextOp[] {
	const result: TextOp[] = [];
	for (const op of ops) {
		if (
			typeof op.insert !== 'string' ||
			op.attributes?.code ||
			op.attributes?.unlink ||
			op.attributes?.['code-block'] ||
			(ignoreExistingLinks && isOpLink(op)) ||
			isOpLink(op)
		) {
			if (typeof op.insert === 'string') pushText(result, op.insert, op.attributes);
			else result.push(op);
			continue;
		}
		const text = op.insert;
		let position = 0;
		for (const match of detectLinks({ input: text })) {
			if (match.offset < position) continue;
			pushText(result, text.slice(position, match.offset), op.attributes);
			pushText(result, match.text, { ...op.attributes, link: match.url });
			position = match.offset + match.text.length;
		}
		pushText(result, text.slice(position), op.attributes);
	}
	return result;
}
