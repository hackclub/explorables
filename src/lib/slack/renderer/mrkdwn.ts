// slack's mrkdwn tokenizer

export type MrkdwnNode =
	| { type?: undefined; text: string }
	| { type: 'bold' | 'italic' | 'strike' | 'code' | 'pre' | 'quote' | 'highlight'; contents: MrkdwnNode[] }
	| { type: 'quote_prefix' | 'long_quote_prefix' | 'line_break' | 'paragraph_break' | 'space_hard' }
	| { type: 'link'; url: string; contents: MrkdwnNode[] }
	| { type: 'command'; data: MrkdwnCommand; token: string; fallback: string }
	| { type: 'member'; id: string; fallback?: string }
	| { type: 'channel'; id: string; name?: string }
	| { type: 'emoji' | 'jumbomoji'; name: string }
	| { type: 'hex'; color: string }
	| { type: 'unknown'; token: string };

export type MrkdwnCommand =
	| { type: 'here' | 'channel' | 'everyone' | 'group' }
	| { type: 'subteam'; id?: string; label?: string }
	| { type: 'date'; ts?: string; format?: string; link?: string; label?: string }
	| { type: 'unknown' };

const B_START = '<B:START>';
const B_END = '<B:END>';
const PRE_START = '<PRE:START>';
const PRE_END = '<PRE:END>';
const CODE_START = '<CODE:START>';
const CODE_END = '<CODE:END>';
const I_START = '<I:START>';
const I_END = '<I:END>';
const STRIKE_START = '<STRIKE:START>';
const STRIKE_END = '<STRIKE:END>';
const QUOTE_START = '<QUOTE:START>';
const QUOTE_PREFIX = '<QUOTE:PREFIX>';
const LONGQUOTE_PREFIX = '<LONGQUOTE:PREFIX>';
const QUOTE_END = '<QUOTE:END>';
const LINK_END = '<LINK:END>';
const LINE_BREAK = '<LINE:BREAK>';
const PARA_BREAK = '<PARA:BREAK>';
const SPACE_HARD = '<SPACE:HARD>';
const TRIPLE_BACKTICK_PLACEHOLDER = '<TRIPLE_BACKTICK_PLACEHOLDER>';
const TRIPLE_BACKTICK_FULLWIDTH_PLACEHOLDER = '<TRIPLE_BACKTICK_FULLWIDTH_PLACEHOLDER>';

const LETTERS =
	'A-Za-z\u00AA\u00B5\u00BA\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02C1\u02C6-\u02D1\u02E0-\u02E4\u02EC\u02EE\u0370-\u0374\u0376\u0377\u037A-\u037D\u037F\u0386\u0388-\u038A\u038C\u038E-\u03A1\u03A3-\u03F5\u03F7-\u0481\u048A-\u052F\u0531-\u0556\u0559\u0561-\u0587\u05D0-\u05EA\u05F0-\u05F2\u0620-\u064A\u066E\u066F\u0671-\u06D3\u06D5\u06E5\u06E6\u06EE\u06EF\u06FA-\u06FC\u06FF\u0710\u0712-\u072F\u074D-\u07A5\u07B1\u07CA-\u07EA\u07F4\u07F5\u07FA\u0800-\u0815\u081A\u0824\u0828\u0840-\u0858\u08A0-\u08B4\u08B6-\u08BD\u0904-\u0939\u093D\u0950\u0958-\u0961\u0971-\u0980\u0985-\u098C\u098F\u0990\u0993-\u09A8\u09AA-\u09B0\u09B2\u09B6-\u09B9\u09BD\u09CE\u09DC\u09DD\u09DF-\u09E1\u09F0\u09F1\u0A05-\u0A0A\u0A0F\u0A10\u0A13-\u0A28\u0A2A-\u0A30\u0A32\u0A33\u0A35\u0A36\u0A38\u0A39\u0A59-\u0A5C\u0A5E\u0A72-\u0A74\u0A85-\u0A8D\u0A8F-\u0A91\u0A93-\u0AA8\u0AAA-\u0AB0\u0AB2\u0AB3\u0AB5-\u0AB9\u0ABD\u0AD0\u0AE0\u0AE1\u0AF9\u0B05-\u0B0C\u0B0F\u0B10\u0B13-\u0B28\u0B2A-\u0B30\u0B32\u0B33\u0B35-\u0B39\u0B3D\u0B5C\u0B5D\u0B5F-\u0B61\u0B71\u0B83\u0B85-\u0B8A\u0B8E-\u0B90\u0B92-\u0B95\u0B99\u0B9A\u0B9C\u0B9E\u0B9F\u0BA3\u0BA4\u0BA8-\u0BAA\u0BAE-\u0BB9\u0BD0\u0C05-\u0C0C\u0C0E-\u0C10\u0C12-\u0C28\u0C2A-\u0C39\u0C3D\u0C58-\u0C5A\u0C60\u0C61\u0C80\u0C85-\u0C8C\u0C8E-\u0C90\u0C92-\u0CA8\u0CAA-\u0CB3\u0CB5-\u0CB9\u0CBD\u0CDE\u0CE0\u0CE1\u0CF1\u0CF2\u0D05-\u0D0C\u0D0E-\u0D10\u0D12-\u0D3A\u0D3D\u0D4E\u0D54-\u0D56\u0D5F-\u0D61\u0D7A-\u0D7F\u0D85-\u0D96\u0D9A-\u0DB1\u0DB3-\u0DBB\u0DBD\u0DC0-\u0DC6\u0E01-\u0E30\u0E32\u0E33\u0E40-\u0E46\u0E81\u0E82\u0E84\u0E87\u0E88\u0E8A\u0E8D\u0E94-\u0E97\u0E99-\u0E9F\u0EA1-\u0EA3\u0EA5\u0EA7\u0EAA\u0EAB\u0EAD-\u0EB0\u0EB2\u0EB3\u0EBD\u0EC0-\u0EC4\u0EC6\u0EDC-\u0EDF\u0F00\u0F40-\u0F47\u0F49-\u0F6C\u0F88-\u0F8C\u1000-\u102A\u103F\u1050-\u1055\u105A-\u105D\u1061\u1065\u1066\u106E-\u1070\u1075-\u1081\u108E\u10A0-\u10C5\u10C7\u10CD\u10D0-\u10FA\u10FC-\u1248\u124A-\u124D\u1250-\u1256\u1258\u125A-\u125D\u1260-\u1288\u128A-\u128D\u1290-\u12B0\u12B2-\u12B5\u12B8-\u12BE\u12C0\u12C2-\u12C5\u12C8-\u12D6\u12D8-\u1310\u1312-\u1315\u1318-\u135A\u1380-\u138F\u13A0-\u13F5\u13F8-\u13FD\u1401-\u166C\u166F-\u167F\u1681-\u169A\u16A0-\u16EA\u16F1-\u16F8\u1700-\u170C\u170E-\u1711\u1720-\u1731\u1740-\u1751\u1760-\u176C\u176E-\u1770\u1780-\u17B3\u17D7\u17DC\u1820-\u1877\u1880-\u1884\u1887-\u18A8\u18AA\u18B0-\u18F5\u1900-\u191E\u1950-\u196D\u1970-\u1974\u1980-\u19AB\u19B0-\u19C9\u1A00-\u1A16\u1A20-\u1A54\u1AA7\u1B05-\u1B33\u1B45-\u1B4B\u1B83-\u1BA0\u1BAE\u1BAF\u1BBA-\u1BE5\u1C00-\u1C23\u1C4D-\u1C4F\u1C5A-\u1C7D\u1C80-\u1C88\u1CE9-\u1CEC\u1CEE-\u1CF1\u1CF5\u1CF6\u1D00-\u1DBF\u1E00-\u1F15\u1F18-\u1F1D\u1F20-\u1F45\u1F48-\u1F4D\u1F50-\u1F57\u1F59\u1F5B\u1F5D\u1F5F-\u1F7D\u1F80-\u1FB4\u1FB6-\u1FBC\u1FBE\u1FC2-\u1FC4\u1FC6-\u1FCC\u1FD0-\u1FD3\u1FD6-\u1FDB\u1FE0-\u1FEC\u1FF2-\u1FF4\u1FF6-\u1FFC\u2071\u207F\u2090-\u209C\u2102\u2107\u210A-\u2113\u2115\u2119-\u211D\u2124\u2126\u2128\u212A-\u212D\u212F-\u2139\u213C-\u213F\u2145-\u2149\u214E\u2183\u2184\u2C00-\u2C2E\u2C30-\u2C5E\u2C60-\u2CE4\u2CEB-\u2CEE\u2CF2\u2CF3\u2D00-\u2D25\u2D27\u2D2D\u2D30-\u2D67\u2D6F\u2D80-\u2D96\u2DA0-\u2DA6\u2DA8-\u2DAE\u2DB0-\u2DB6\u2DB8-\u2DBE\u2DC0-\u2DC6\u2DC8-\u2DCE\u2DD0-\u2DD6\u2DD8-\u2DDE\u2E2F\u3005\u3006\u3031-\u3035\u303B\u303C\u3041-\u3096\u309D-\u309F\u30A1-\u30FA\u30FC-\u30FF\u3105-\u312D\u3131-\u318E\u31A0-\u31BA\u31F0-\u31FF\u3400-\u4DB5\u4E00-\u9FD5\uA000-\uA48C\uA4D0-\uA4FD\uA500-\uA60C\uA610-\uA61F\uA62A\uA62B\uA640-\uA66E\uA67F-\uA69D\uA6A0-\uA6E5\uA717-\uA71F\uA722-\uA788\uA78B-\uA7AE\uA7B0-\uA7B7\uA7F7-\uA801\uA803-\uA805\uA807-\uA80A\uA80C-\uA822\uA840-\uA873\uA882-\uA8B3\uA8F2-\uA8F7\uA8FB\uA8FD\uA90A-\uA925\uA930-\uA946\uA960-\uA97C\uA984-\uA9B2\uA9CF\uA9E0-\uA9E4\uA9E6-\uA9EF\uA9FA-\uA9FE\uAA00-\uAA28\uAA40-\uAA42\uAA44-\uAA4B\uAA60-\uAA76\uAA7A\uAA7E-\uAAAF\uAAB1\uAAB5\uAAB6\uAAB9-\uAABD\uAAC0\uAAC2\uAADB-\uAADD\uAAE0-\uAAEA\uAAF2-\uAAF4\uAB01-\uAB06\uAB09-\uAB0E\uAB11-\uAB16\uAB20-\uAB26\uAB28-\uAB2E\uAB30-\uAB5A\uAB5C-\uAB65\uAB70-\uABE2\uAC00-\uD7A3\uD7B0-\uD7C6\uD7CB-\uD7FB\u8C48-\uFA6D\uFA70-\uFAD9\uFB00-\uFB06\uFB13-\uFB17\uFB1D\uFB1F-\uFB28\uFB2A-\uFB36\uFB38-\uFB3C\uFB3E\uFB40\uFB41\uFB43\uFB44\uFB46-\uFBB1\uFBD3-\uFD3D\uFD50-\uFD8F\uFD92-\uFDC7\uFDF0-\uFDFB\uFE70-\uFE74\uFE76-\uFEFC\uFF21-\uFF3A\uFF41-\uFF5A\uFF66-\uFFBE\uFFC2-\uFFC7\uFFCA-\uFFCF\uFFD2-\uFFD7\uFFDA-\uFFDC';
const DIGITS = '0-9\uFF10-\uFF19';
const HALFWIDTH_FULLWIDTH_FORMS = '\uFF00-\uFFEF';
const JAPANESE = `\u3040-\u309F\u30A0-\u30FF\u31F0-\u31FF${HALFWIDTH_FULLWIDTH_FORMS}`;
const CJK_PUNCTUATION = '\u3001-\u303F';
const CJK_IDEOGRAPHS_AND_PUNCTUATION = `\u3400-\u4DBF\u4E00-\u62FF\u6300-\u77FF\u7800-\u8CFF\u8D00-\u9FFF\u2E80-\u2EFF\u2F00-\u2FDF\u2FF0-\u2FFF${CJK_PUNCTUATION}\u31C0-\u31EF\u3200-\u32FF\u3300-\u33FF\u8C48-\uFAFF\uFE30-\uFE4F`;
const CJK = `${JAPANESE}${CJK_IDEOGRAPHS_AND_PUNCTUATION}`;
const INTRA_WORD_CHARS = `${LETTERS}${DIGITS}${CJK_PUNCTUATION}${HALFWIDTH_FULLWIDTH_FORMS}`;
const WORD = `[${INTRA_WORD_CHARS}]`;
const NON_WORD = `[^${INTRA_WORD_CHARS}]`;
const NON_DIGIT = `[^${DIGITS}]`;
const LATIN_PUNCTUATION = '\\\\\\/\\?\\.,\\-!\\^;:%$#+="\'\u2026\u2000-\u206F\u2E00-\u2E7F';
const OPENING_SYMBOLS = '{(\\[';
const CLOSING_SYMBOLS = '})\\]';
const PLACEHOLDER_BASE = '\uE022-\uE022';

const FULLWIDTH_BOLD = '\uFF0A';
const FULLWIDTH_CODE = '\uFF40';
const FULLWIDTH_ITALIC = '\uFF3F';
const FULLWIDTH_PRE = '\uFF40\uFF40\uFF40';
const FULLWIDTH_QUOTE = '\uFF1E';
const FULLWIDTH_LONG_QUOTE = '\uFF1E\uFF1E\uFF1E';
const EMOJI_CHARS =
	"a-zA-Z0-9\u00E0\u00E1\u00E2\u00E4\u00E3\u00E8\u00E9\u00EA\u00EB\u00ED\u00EE\u00EF\u00F3\u00F6\u00F4\u00F5\u0153\u00FA\u00F9\u00FB\u00FC\u00FF\u00E7\u00DF\u00F1\u00C0\u00C1\u00C2\u00C4\u00C3\u00C8\u00C9\u00CA\u00CB\u00CD\u00CE\u00CF\u00D3\u00D6\u00D4\u00D5\u0152\u00DA\u00D9\u00DB\u00DC\u0178\u00C7\u00D1\u3041-\u3096\u30A0-\u30FF\uFF61-\uFF9F\u3400-\u4DB5\u4E00-\u9FCB\u8C48-\uFA6A\u2E80-\u2FD5\uFF41-\uFF5A\uFF10-\uFF19-_+'\uFF3F\uFF0B\u30FC\u3005";

// slack compiles these with haxe's EReg, which drops the `u` flag
const boldIntraWordRx = new RegExp(
	`(?=[^\r][${FULLWIDTH_BOLD}]|[${FULLWIDTH_BOLD}])(^|(?=(?![${FULLWIDTH_BOLD}])(?:(?:${NON_WORD})[${FULLWIDTH_BOLD}]|${NON_DIGIT}[${FULLWIDTH_BOLD}](?=${WORD})${NON_DIGIT}))[^\r])([${FULLWIDTH_BOLD}])(?!\\2\\2\\2)(?=\\S)((?:(?!\\2)[^\r])*?(?=(?=${WORD})${NON_DIGIT}[${FULLWIDTH_BOLD}]${NON_DIGIT}|[^\\s${FULLWIDTH_BOLD}][${FULLWIDTH_BOLD}](?:${NON_WORD}|[${CJK}]|$)).)(?=[${FULLWIDTH_BOLD}](?:[^${FULLWIDTH_BOLD}]|$))\\2`,
	'g'
);
const codeIntraWordRx = new RegExp(
	`(^|\\s|[${FULLWIDTH_BOLD}]|[${LATIN_PUNCTUATION}]|[${OPENING_SYMBOLS}]|${WORD}|[${CJK}])([${FULLWIDTH_CODE}])([^${FULLWIDTH_CODE}\n\r]*?\\S *)?\\2`,
	'g'
);
const italicFullWidthRx = new RegExp(
	`(?!:.+:)(^|\\s|[${LATIN_PUNCTUATION}]|[${OPENING_SYMBOLS}])([${FULLWIDTH_ITALIC}])(.*?\\S *)?\\2(?=$|\\s|[${LATIN_PUNCTUATION}]|[${OPENING_SYMBOLS}]|[${CLOSING_SYMBOLS}]|[${PLACEHOLDER_BASE}])`,
	'g'
);
const preIntraWordRx = new RegExp(
	`(^|\\s|[${FULLWIDTH_BOLD}]|[${FULLWIDTH_ITALIC}]|[${LATIN_PUNCTUATION}]|[${OPENING_SYMBOLS}]|${WORD}|[${CJK}])(${FULLWIDTH_PRE})([\\s\\S]*?)?\\2(?=$|\\s|[${FULLWIDTH_BOLD}]|[${FULLWIDTH_ITALIC}]|[${LATIN_PUNCTUATION}]|[${CLOSING_SYMBOLS}]|${WORD}|[${CJK}])`,
	'g'
);
const quoteFullWidthRx = new RegExp(
	`(^|\n)${FULLWIDTH_QUOTE}(?![\\W_](?:&lt;|&gt;|\uFF1C|\uFF1E|[\\|\\/\\\\\\[\\]{}\\(\\)Dpb](?=\\s|$)))(([^\n]*)(\n[&gt;|${FULLWIDTH_QUOTE}][^\n]*)*)`,
	'g'
);
const longQuoteFullWidthRx = new RegExp(`(^|\n)${FULLWIDTH_LONG_QUOTE}([\\s\\S]*$)`, '');
const boldRx =
	/(^|\s|[/?.,\-!^;:{([%$#+=\u2000-\u206F\u2E00-\u2E7F"])\*([^*\n]*?\S *)?\*(?=$|\s|[/?.,'\-!^;:})\]%$~{[<#+=\u2000-\u206F\u2E00-\u2E7F\u2026"\uE022])/g;
const strikeRx =
	/(^|\s|[/?.,\-!^;:{([%$#+=\u2000-\u206F\u2E00-\u2E7F"])~([^~\n]*? *\S)?~(?=$|\s|[/?.,'\-!^;:})\]%$~{[<#+=\u2000-\u206F\u2E00-\u2E7F\u2026"\uE022])/g;
const codeRx = /(^|\s|[~_*\\/?.,\-!^;:{([%$#+=\u2000-\u206F\u2E00-\u2E7F"])`([^`\n]*?\S *)?`/g;
const italicRx =
	/(?!:.+:)(^|\s|[/?.,\-!^;:{([%$#+=\u2000-\u206F\u2E00-\u2E7F"])_(.*?\S *)?_(?=$|\s|[/?.,'\-!^;:})\]%$~*`{[<#+=\u2000-\u206F\u2E00-\u2E7F\u2026"\uE022])/g;
const preRx =
	/(^|\s|[_*?.,\-!^;:{([%$#+=\u2000-\u206F\u2E00-\u2E7F"])```([\s\S]*?)?```(?=$|\s|[_*?.,\-!^;:})\]%$#+=\u2000-\u206F\u2E00-\u2E7F\u2026"])/g;
const quoteRx = /(^|\n)&gt;(?![\W_](?:&lt;|&gt;|[|/\\[\]{}()](?=\s|$)))(([^\n]*)(\n&gt;[^\n]*)*)/g;
const longQuoteRx = /(^|\n)&gt;&gt;&gt;([\s\S]*$)/;
const emojiPattern = `:[${EMOJI_CHARS}]+:`;
const jumbomojiRx = new RegExp(
	`^(${emojiPattern}(:skin-tone-[2-6]:)?(?:\\u200D|(\\u200D(\u2640|\u2640\uFE0F|\u2642|\u2642\uFE0F)))?(\\s)*){1,23}$`,
	'g'
);
const emojiWithSurroundingRx = new RegExp(`([0-9]{1,2})?(${emojiPattern}(?::skin-tone-[2-6]:)?)([0-9]{2})?`, 'g');
const urlRx =
	/((ftp|http|https|file):\/\/|\bw{3}\.)[a-z0-9\-.]+[a-z]+(:[a-z0-9]*)?\/?([@a-z0-9\-._?,'()*/\\+&amp;%:!$#=~*])*/i;
const ipv6Rx = /(?:^|[^:A-F0-9])(?:[A-F0-9]{1,4}:){7}[A-F0-9]{1,4}(?:[^:A-F0-9]|$)/gi;

type Match = RegExpExecArray;

/** haxe's EReg.map: replaces each match (or only the first, for non-global patterns) with `replace(match)` */
function mapMatches(re: RegExp, text: string, replace: (m: Match) => string): string {
	let pos = 0;
	let out = '';
	while (pos < text.length) {
		let m: Match | null;
		if (re.global) {
			re.lastIndex = pos;
			m = re.exec(text);
		} else {
			m = re.exec(text.slice(pos));
			if (m) m.index += pos;
		}
		if (!m) {
			out += text.slice(pos);
			break;
		}
		out += `${text.slice(pos, m.index)}${replace(m)}`;
		if (m[0].length === 0) {
			out += text.charAt(m.index);
			pos = m.index + 1;
		} else pos = m.index + m[0].length;
		if (!re.global) break;
	}
	if (!re.global && pos > 0 && pos < text.length) out += text.slice(pos);
	return out;
}

function test(re: RegExp, text: string): boolean {
	re.lastIndex = 0;
	return re.test(text);
}

const isSpaceCode = (code: number) => (code > 8 && code < 14) || code === 32;

function trimSpaces(text: string): string {
	let start = 0;
	let end = text.length;
	while (start < end && isSpaceCode(text.charCodeAt(start))) start++;
	while (end > start && isSpaceCode(text.charCodeAt(end - 1))) end--;
	return text.slice(start, end);
}

const replaceAll = (text: string, find: string, replacement: string) => text.split(find).join(replacement);

interface Placeholder {
	str: string;
	placeholder: string;
}

let placeholderCount = 0;

function placehold(list: Placeholder[], str: string | undefined): string {
	if (!str) return '';
	const placeholder = `${str.startsWith('\n') ? '\n' : ''}${PLACEHOLDER_BASE}${placeholderCount++}-`;
	list.push({ str, placeholder });
	return placeholder;
}

function swapOutPlaceholders(list: Placeholder[], text: string): string {
	for (let i = list.length - 1; i >= 0; i--) text = replaceAll(text, list[i].placeholder, list[i].str);
	return text;
}

function encodeForPre(text = ''): string {
	return text.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, LINE_BREAK);
}

function removeSmartQuotes(text = ''): string {
	return text.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"');
}

interface TokenizeOptions {
	jumbomoji: boolean;
}

function doEmoji(text: string, placeholders: Placeholder[], allowJumbo: boolean, options: TokenizeOptions): string {
	const kind = allowJumbo && options.jumbomoji && test(jumbomojiRx, text) ? 'JUMBOMOJI' : 'EMOJI';
	return mapMatches(emojiWithSurroundingRx, text, (m) => {
		const [whole, before, emoji, after] = m;
		// "12:30:45" is a time, not :30:
		if (before != null && after != null && emoji.length === 4 && /^:[0-9]{2}:$/.test(emoji)) return whole;
		return placehold(placeholders, `${before ?? ''}<${kind}:COLONS ${emoji}>${after ?? ''}`);
	});
}

function isLabelUrl(label: string, url: string): boolean {
	if (label === url || replaceAll(label, '"', '%22') === url) return true;
	const protocol = /^\w+:\/\//.exec(url)?.[0] ?? '';
	return protocol !== '' && `${protocol}${label}` === url;
}

/** replaces `<...>` sequences with placeholders, turning links into LINK tokens */
function doMarkup(
	text: string,
	placeholders: Placeholder[],
	emojiPlaceholders: Placeholder[],
	mode: 'NORMAL' | 'EDIT',
	options: TokenizeOptions
): string {
	return mapMatches(/<(.*?)>/g, text, (m) => {
		const [whole, inner] = m;
		if ('#@!%'.includes(inner.charAt(0)) && inner !== '') return placehold(placeholders, whole);
		const parts = inner.split('|');
		const url = (parts.shift() ?? '').replace(/"/g, '&quot;');
		let label = parts.join('|');
		if (label === '') label = url;
		label = trimSpaces(label);
		if (url.startsWith('<')) {
			return placehold(placeholders, `&lt;${inner.replace(/</g, '&lt;').replace(/>/g, '&gt;')}&gt;`);
		}
		label = label.replace(/</g, '&lt;').replace(/>/g, '&gt;');
		if (mode === 'EDIT') return label;
		if (isLabelUrl(label, url)) label = placehold(placeholders, label);
		label = mapMatches(urlRx, label, (u) => placehold(placeholders, u[0]));
		label = doSpecials(label, placeholders);
		const plain = doMarkup(text, [], [], 'EDIT', options);
		const jumbo = plain === label && test(jumbomojiRx, plain);
		label = doEmoji(label, emojiPlaceholders, jumbo, options);
		return placehold(placeholders, `<LINK:START ${url}>${label}${LINK_END}`);
	});
}

const hasPrePair = (text: string) => text.includes(PRE_START) && text.includes(PRE_END);

/** bold, italic, strike, code, pre and quotes, innermost formatting first */
function doSpecials(text: string, placeholders: Placeholder[]): string {
	text = mapMatches(preIntraWordRx, text, (m) => {
		const [whole, before] = m;
		let body = m[3];
		if (body == null || trimSpaces(body) === '') return whole;
		if (body.startsWith('\n')) body = body.slice(1);
		return `${before}${PRE_START}${placehold(placeholders, removeSmartQuotes(encodeForPre(body)))}${PRE_END}`;
	});
	text = mapMatches(preRx, text, (m) => {
		const [whole, before] = m;
		let body = m[2];
		if (body == null || trimSpaces(body) === '') return whole;
		body = replaceAll(replaceAll(body, PRE_START, '\uFF40\uFF40\uFF40'), PRE_END, '\uFF40\uFF40\uFF40');
		if (body.startsWith('\n')) body = body.slice(1);
		return `${before}${PRE_START}${placehold(placeholders, removeSmartQuotes(encodeForPre(body)))}${PRE_END}`;
	});
	text = replaceAll(text, '```', TRIPLE_BACKTICK_PLACEHOLDER);
	text = replaceAll(text, FULLWIDTH_PRE, TRIPLE_BACKTICK_FULLWIDTH_PLACEHOLDER);
	const restoreBackticks = (body: string) =>
		replaceAll(
			replaceAll(body, TRIPLE_BACKTICK_PLACEHOLDER, '```'),
			TRIPLE_BACKTICK_FULLWIDTH_PLACEHOLDER,
			FULLWIDTH_PRE
		);
	text = mapMatches(codeIntraWordRx, text, (m) => {
		const [whole, before] = m;
		const body = m[3];
		if (!body || /[`\uFF40]/.test(body.charAt(0)) || /[`\uFF40]/.test(body.charAt(body.length - 1)) || hasPrePair(body))
			return whole;
		return `${before}${CODE_START}${placehold(placeholders, restoreBackticks(removeSmartQuotes(body)))}${CODE_END}`;
	});
	text = mapMatches(codeRx, text, (m) => {
		const [whole, before] = m;
		let body = m[2];
		if (!body || body.startsWith('`') || body.endsWith('`') || hasPrePair(body)) return whole;
		body = replaceAll(replaceAll(body, CODE_START, FULLWIDTH_CODE), CODE_END, FULLWIDTH_CODE);
		return `${before}${CODE_START}${placehold(placeholders, restoreBackticks(removeSmartQuotes(body)))}${CODE_END}`;
	});
	text = restoreBackticks(text);
	text = mapMatches(italicFullWidthRx, text, (m) => {
		const [whole, before] = m;
		const body = m[3];
		return body &&
			/[^_\uFF3F*\uFF0A`\uFF40~]/.test(body) &&
			!body.startsWith(FULLWIDTH_ITALIC) &&
			!body.endsWith(FULLWIDTH_ITALIC)
			? `${before}${I_START}${doSpecials(body, placeholders)}${I_END}`
			: whole;
	});
	text = mapMatches(italicRx, text, (m) => {
		const [whole, before] = m;
		const body = m[2];
		return body && /[^_*`~]/.test(body) && !body.startsWith('_') && !body.endsWith('_')
			? `${before}${I_START}${doSpecials(body, placeholders)}${I_END}`
			: whole;
	});
	text = mapMatches(boldIntraWordRx, text, (m) => {
		const [whole, before] = m;
		const body = m[3];
		return body && /[^_*\uFF0A`~]/.test(body) && !body.startsWith('*') && !body.endsWith('*')
			? `${before}${B_START}${doSpecials(body, placeholders)}${B_END}`
			: whole;
	});
	const paddedBothSides = (body: string) => body.startsWith(' ') && body.endsWith(' ');
	text = mapMatches(boldRx, text, (m) => {
		const [whole, before] = m;
		const body = m[2];
		return body && /[^_*`~]/.test(body) && !body.startsWith('*') && !body.endsWith('*') && !paddedBothSides(body)
			? `${before}${B_START}${doSpecials(body, placeholders)}${B_END}`
			: whole;
	});
	text = mapMatches(strikeRx, text, (m) => {
		const [whole, before] = m;
		const body = m[2];
		return body && /[^_*`~]/.test(body) && !body.startsWith('~') && !body.endsWith('~') && !paddedBothSides(body)
			? `${before}${STRIKE_START}${doSpecials(body, placeholders)}${STRIKE_END}`
			: whole;
	});
	const stripQuoteMarks = (body: string, marks: RegExp) =>
		mapMatches(marks, body, (q) => (q[2] != null && q[2] !== '' ? q[0] : ''));
	text = mapMatches(longQuoteFullWidthRx, text, (m) => {
		const [whole, before, body] = m;
		if (whole === FULLWIDTH_LONG_QUOTE) return FULLWIDTH_LONG_QUOTE;
		return `${before}${QUOTE_START}${LONGQUOTE_PREFIX}${stripQuoteMarks(body, /^([\s]*)([&gt;|\uFF1E])*/)}${QUOTE_END}`;
	});
	text = mapMatches(longQuoteRx, text, (m) => {
		const [whole, before, body] = m;
		if (whole === '&gt;&gt;&gt;') return '&gt;&gt;&gt;';
		return `${before}${QUOTE_START}${LONGQUOTE_PREFIX}${stripQuoteMarks(body, /^([\s]*)(&gt;)*/)}${QUOTE_END}`;
	});
	text = mapMatches(quoteFullWidthRx, text, (m) => {
		const [whole, before, body] = m;
		if (whole === FULLWIDTH_QUOTE) return whole;
		return `${before}${QUOTE_START}${QUOTE_PREFIX}${body.replace(/\n\uFF1E/g, `\n${QUOTE_PREFIX}`)}${QUOTE_END}`;
	});
	text = mapMatches(quoteRx, text, (m) => {
		const [whole, before, body] = m;
		if (whole === '&gt;') return whole;
		return `${before}${QUOTE_START}${QUOTE_PREFIX}${body.replace(/\n&gt;/g, `\n${QUOTE_PREFIX}`)}${QUOTE_END}`;
	});
	return mapMatches(ipv6Rx, text, (m) => placehold(placeholders, m[0]));
}

/** slack's token string: the text with formatting replaced by `<TOKEN>` markers */
export function tokenizeMrkdwnToString(input: string, options: TokenizeOptions = { jumbomoji: true }): string {
	let text = trimSpaces(input);
	if (text.length === 0) return '';
	const markup: Placeholder[] = [];
	const emoji: Placeholder[] = [];
	text = text.replace(/(\r\n|\r|\u2028|\u2029)/g, '\n');
	text = doMarkup(text, markup, emoji, 'NORMAL', options);
	text = text.replace(/^[\u200B]+|[\u200B]+$/gm, '');
	text = text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
	const specials: Placeholder[] = [];
	text = doSpecials(text, specials);
	text = doEmoji(text, emoji, true, options);
	text = mapMatches(/(\W|^)(#[A-Fa-f0-9]{6})(\b)/g, text, (m) => `${m[1]}${m[2]}<HEX:BLOCK ${m[2]}>${m[3]}`);
	text = swapOutPlaceholders(specials, text);
	text = replaceAll(text, `${CODE_START} `, `${CODE_START}${SPACE_HARD}`);
	text = replaceAll(text, ` ${CODE_END}`, `${SPACE_HARD}${CODE_END}`);
	for (let pass = 0; pass < 2; pass++) text = mapMatches(/(.)\n(.)/g, text, (m) => `${m[1]}${LINE_BREAK}${m[2]}`);
	text = mapMatches(/(.)\n/g, text, (m) => m[1]);
	text = text.replace(/\n/g, PARA_BREAK);
	text = replaceAll(text, `${LINE_BREAK}${PRE_START}`, PRE_START);
	text = replaceAll(text, `${LINE_BREAK}${QUOTE_START}`, QUOTE_START);
	text = replaceAll(text, `${PRE_END}${LINE_BREAK}`, PRE_END);
	text = replaceAll(text, `${QUOTE_END}${LINE_BREAK}`, QUOTE_END);
	text = replaceAll(text, '&nbsp;&nbsp;', ` ${LINE_BREAK}`);
	text = replaceAll(text, '\t', SPACE_HARD.repeat(4));
	text = replaceAll(text, '  ', ` ${SPACE_HARD}`);
	text = text.replace(/^ /g, SPACE_HARD);
	text = swapOutPlaceholders(markup, text);
	return swapOutPlaceholders(emoji, text);
}

/** slack's token array: the token string split into `<TOKEN>`s and text runs */
export function tokenizeMrkdwn(input: string, options?: TokenizeOptions): string[] {
	const text = tokenizeMrkdwnToString(input, options);
	const tokens: string[] = [];
	let last = 0;
	for (const m of text.matchAll(/<(.*?)>/g)) {
		if (m.index !== last) tokens.push(text.slice(last, m.index));
		tokens.push(m[0]);
		last = m.index + m[0].length;
	}
	if (last < text.length) tokens.push(text.slice(last));
	return tokens;
}

const BROADCASTS = new Set(['here', 'channel', 'everyone']);

/** parses `<!here>`, `<!subteam^S123|@team>`, `<!date^ts^format^link|fallback>` */
export function parseCommandToken(token: string): MrkdwnCommand | undefined {
	if (!token.startsWith('<!')) return undefined;
	const [head, label] = token.slice(2, -1).split('|');
	const [type, ...args] = head.split('^');
	if (type === 'group' || BROADCASTS.has(type)) return { type: type as 'here' };
	if (type === 'subteam') return { type, label, id: args[0] };
	if (type === 'date') return { type, label, ts: args[0], format: args[1], link: args[2] };
	return { type: 'unknown' };
}

const PAIRED: Record<string, string> = {
	[B_START]: B_END,
	[I_START]: I_END,
	[CODE_START]: CODE_END,
	[STRIKE_START]: STRIKE_END,
	[PRE_START]: PRE_END,
	[QUOTE_START]: QUOTE_END
};
const CLOSERS: Record<string, string> = Object.fromEntries(Object.entries(PAIRED).map(([start, end]) => [end, start]));

const SIMPLE_TOKENS: Record<string, { type: string; endToken?: string }> = {
	[B_START]: { type: 'bold', endToken: B_END },
	[I_START]: { type: 'italic', endToken: I_END },
	[STRIKE_START]: { type: 'strike', endToken: STRIKE_END },
	[CODE_START]: { type: 'code', endToken: CODE_END },
	[QUOTE_START]: { type: 'quote', endToken: QUOTE_END },
	[PRE_START]: { type: 'pre', endToken: PRE_END },
	[QUOTE_PREFIX]: { type: 'quote_prefix' },
	[LONGQUOTE_PREFIX]: { type: 'long_quote_prefix' },
	[LINE_BREAK]: { type: 'line_break' },
	[PARA_BREAK]: { type: 'paragraph_break' },
	[SPACE_HARD]: { type: 'space_hard' },
	'<HIGHLIGHT:START>': { type: 'highlight', endToken: '<HIGHLIGHT:END>' }
};

const startsWithToken = (token: string, prefix: string) => token.startsWith(prefix.slice(0, -1));

/** closes and reopens formatting that overlaps, so every start has its end inside the same parent */
function balanceTokens(tokens: string[]): string[] {
	const out = tokens.slice();
	const open: string[] = [];
	for (let i = 0; i < out.length; i++) {
		const token = out[i];
		if (Object.hasOwn(PAIRED, token)) open.push(token);
		else if (Object.hasOwn(CLOSERS, token)) {
			const at = open.lastIndexOf(CLOSERS[token]);
			const inner = open.slice(at + 1);
			open.splice(at, 1);
			for (const start of inner.slice().reverse()) {
				out.splice(i, 0, PAIRED[start]);
				i += 1;
			}
			for (const start of inner) {
				out.splice(i + 1, 0, start);
				i += 1;
			}
		}
	}
	return out;
}

function countConsumed(nodes: MrkdwnNode[]): number {
	return nodes.reduce((sum, node) => sum + ('contents' in node ? countConsumed(node.contents) + 1 : 0) + 1, 0);
}

function buildTree(tokens: string[], endToken?: string): MrkdwnNode[] {
	const nodes: MrkdwnNode[] = [];
	for (let i = 0; i < tokens.length; i++) {
		const token = tokens[i];
		if (token === endToken) break;
		const simple = SIMPLE_TOKENS[token];
		if (simple) {
			const node = { type: simple.type } as MrkdwnNode & { contents?: MrkdwnNode[] };
			if (simple.endToken) {
				node.contents = buildTree(tokens.slice(i + 1), simple.endToken);
				i += countConsumed(node.contents) + 1;
			}
			nodes.push(node);
		} else if (token.startsWith('<')) {
			if (startsWithToken(token, '<LINK:START>')) {
				const contents = buildTree(tokens.slice(i + 1), LINK_END);
				nodes.push({ type: 'link', contents, url: token.slice(12, -1) });
				i += countConsumed(contents) + 1;
			} else if (token.startsWith('<!')) {
				nodes.push({ type: 'command', data: parseCommandToken(token)!, token, fallback: token.slice(2, -1) });
			} else if (token.startsWith('<@')) {
				const [id, fallback] = token.slice(2, -1).split('|');
				nodes.push({ type: 'member', id, fallback });
			} else if (token.startsWith('<#')) {
				const [id, name] = token.slice(2, -1).split('|');
				nodes.push({ type: 'channel', id, name });
			} else if (startsWithToken(token, '<EMOJI:COLONS>')) nodes.push({ type: 'emoji', name: token.slice(14, -1) });
			else if (startsWithToken(token, '<JUMBOMOJI:COLONS>'))
				nodes.push({ type: 'jumbomoji', name: token.slice(18, -1) });
			else if (startsWithToken(token, '<HEX:BLOCK>')) nodes.push({ type: 'hex', color: token.slice(11, -1) });
			else nodes.push({ type: 'unknown', token });
		} else nodes.push({ text: token });
	}
	return nodes;
}

/** parses slack mrkdwn (a message's `text`, or a mrkdwn text object) into a tree */
export function parseMrkdwn(text: string, { jumbomoji = true } = {}): MrkdwnNode[] {
	if (!text) return [];
	return buildTree(balanceTokens(tokenizeMrkdwn(text, { jumbomoji })));
}

const NAMED_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };

/** decodes the html entities slack escapes in message text */
export function decodeEntities(text: string): string {
	if (!text.includes('&')) return text;
	return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (whole, name: string) => {
		if (name[0] === '#') {
			const code = name[1] === 'x' || name[1] === 'X' ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1));
			return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
		}
		return NAMED_ENTITIES[name] ?? whole;
	});
}
