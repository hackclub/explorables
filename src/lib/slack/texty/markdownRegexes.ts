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

const boldRegex = generateMarkdownRegex('*');
const italicRegex = generateMarkdownRegex('_');
const codeRegex = generateMarkdownRegex('`');
const strikeRegex = generateMarkdownRegex('~');
const fullwidthItalicRegex = generateMarkdownRegex('＿');

const fullwidthBoldContent = String.raw`(?=\S)((?:(?!＊)[^\r\n])*?(?=(?=[\p{L}\p{N}])\P{N}＊\P{N}|[^\s＊]＊(?:[^\p{L}\p{N}]|[぀-ゟ゠-ヿㇰ-ㇿ＀-￯가-힯ᄀ-ᇿ㄰-㆏ꥠ-꥿ힰ-퟿㐀-䶿一-拿挀-矿砀-賿贀-鿿⺀-⻿⼀-⿟⿰-⿿、-〿㇀-㇯㈀-㋿㌀-㏿豈-﫿︰-﹏]|$)).)`;
const fullwidthBoldRegex = new RegExp(
	String.raw`((?:^|(?=(?!\u{FF0A})(?:[^\p{L}\p{N}]\u{FF0A}|\P{N}\u{FF0A}(?:\p{L})\P{N}))[^\r])\u{FF0A})${fullwidthBoldContent}(?:\u{FF0A}(?:[^\u{FF0A}]|$))`,
	'gu'
);
const fullwidthCodeRegex = /((?:^|\s|\p{P}|\p{L})｀)(?=\S)((?:(?!｀)[^\r\n])*?(?=[^｀\s]).)(?:｀(?:[^｀]|$))/gu;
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
