const leadingBoundary = String.raw`(?:^|[>＞]{1,3}?\s|\s|\p{P}|\+|\||=|$)`;
const codeTrailingBoundary = String.raw`(?:^|\s|\p{P}|\+|\||=|\w|$)`;

function escapeRegExp(text: string): string {
	return text.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
}

function generateMarkdownRegex(delimiter: string): RegExp {
	const escaped = escapeRegExp(delimiter);
	const contentChar = String.raw`[^${delimiter}\s]`;
	const trailing = delimiter !== '`' ? leadingBoundary : codeTrailingBoundary;
	return new RegExp(
		String.raw`(${leadingBoundary}${escaped})((?:${contentChar})|(?:${contentChar}[^${delimiter}\n]*${contentChar}))(?:${escaped})(?=${trailing})`,
		'gu'
	);
}

export const boldRegex = generateMarkdownRegex('*');
export const italicRegex = generateMarkdownRegex('_');
export const codeRegex = generateMarkdownRegex('`');
export const strikeRegex = generateMarkdownRegex('~');
export const fullwidthItalicRegex = generateMarkdownRegex('＿');

const codeBlockFence = '```|' + String.raw`[>＞]?\s?｀｀｀`;
export const codeBlockRegex = new RegExp(
	String.raw`(${leadingBoundary}${codeBlockFence})([\s\S]*?)?(${codeBlockFence})(?=${leadingBoundary})`,
	'gu'
);

const fullwidthBoldContent = String.raw`(?=\S)((?:(?!＊)[^\r\n])*?(?=(?=[\p{L}\p{N}])\P{N}＊\P{N}|[^\s＊]＊(?:[^\p{L}\p{N}]|[぀-ゟ゠-ヿㇰ-ㇿ＀-￯가-힯ᄀ-ᇿ㄰-㆏ꥠ-꥿ힰ-퟿㐀-䶿一-拿挀-矿砀-賿贀-鿿⺀-⻿⼀-⿟⿰-⿿、-〿㇀-㇯㈀-㋿㌀-㏿豈-﫿︰-﹏]|$)).)`;
export const fullwidthBoldRegex = new RegExp(
	String.raw`((?:^|(?=(?!\u{FF0A})(?:[^\p{L}\p{N}]\u{FF0A}|\P{N}\u{FF0A}(?:\p{L})\P{N}))[^\r])\u{FF0A})${fullwidthBoldContent}(?:\u{FF0A}(?:[^\u{FF0A}]|$))`,
	'gu'
);
export const fullwidthCodeRegex = /((?:^|\s|\p{P}|\p{L})｀)(?=\S)((?:(?!｀)[^\r\n])*?(?=[^｀\s]).)(?:｀(?:[^｀]|$))/gu;
const fullwidthFence = '｀｀｀';
export const fullwidthCodeBlockRegex = new RegExp(
	String.raw`((?:^|\s|\p{P}|\p{L})${fullwidthFence})([\s\S]*?)?(${fullwidthFence})(?=$|\s|\p{P}|\p{L})`,
	'gu'
);

export const listItemRegex = /^((?:[>＞]\n?(?:$| |(?=[^_])))?)([\t| ]*)(\*|-|\d+\.)( +)(.*)(\n?)/gm;
export const consecutiveOrderedListRegex = /(\d\.([ \t]).+)\n((?:[>＞]\n?(?:$| |(?=[^_])))?)([\t| ]*)(\d\.([ \t]).)/;
export const leadingConsecutiveOrderedListRegex =
	/^((?:[>＞]\n?(?:$| |(?=[^_])))?)([\t| ]*)(\d\.([ \t]).+)\n((?:[>＞]\n?(?:$| |(?=[^_])))?)([\t| ]*)(\d\.([ \t]).)/;
export const orderedListSymbolRegex = /^(\d+?\.)$/;
export const markdownDelimiters = ['*', '`', '_', '~', '＊', '｀', '＿'];
export const strictMarkdownLinkRegex = /\[(?!\s*?\])(?<text>.[^[]*?)\]\((?<url>(?:(?!\]\()[^\s])*)\)/g;
export const markdownLinkRegex = /\[(?!\s*?\])(?<text>.[^[]*?)\]\((?<url>.+?)\)/g;

/** the format each typed markdown delimiter applies */
export const delimiterFormats: Record<string, string> = {
	'*': 'bold',
	_: 'italic',
	'`': 'code',
	'~': 'strike',
	'>': 'blockquote',
	'＊': 'bold',
	'｀': 'code',
	'＿': 'italic',
	'＞': 'blockquote'
};

export const delimiterRegexes: Record<string, RegExp> = {
	'*': boldRegex,
	_: italicRegex,
	'`': codeRegex,
	'~': strikeRegex,
	'＊': fullwidthBoldRegex,
	'｀': fullwidthCodeRegex,
	'＿': fullwidthItalicRegex
};

export const fullwidthMultilineQuoteRegex = /^＞＞＞ ?/m;
export const multilineQuoteRegex = /^>>> ?/m;
export const quotePrefixRegex = /^[>＞]($| |(?=[^_]))/;
