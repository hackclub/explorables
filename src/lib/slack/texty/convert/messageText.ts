import {
	type DeltaOp,
	getEmojiOpInsertText,
	getMentionOpIdText,
	getMentionOpLabelText,
	isOpChannelMention,
	isOpEmoji,
	isOpMention,
	isOpSearchGenericMention
} from '../deltaOps';
import { getMentionBroadcastKeywords } from './ops';

const escapeHtml = (text: string) =>
	text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function getControlChar(op: DeltaOp, tagChannelsAsSearchGeneric = false): string {
	if (!tagChannelsAsSearchGeneric && isOpChannelMention(op)) return '#';
	return isOpSearchGenericMention(op, tagChannelsAsSearchGeneric) ? '%' : '@';
}

/** Slack's convertContentsToString (texty.value()): mentions as `<@U...|@label>`, emoji as `:name:` */
export function convertContentsToString(
	contents: { contents?: DeltaOp[] } | undefined,
	{ tagChannelsAsSearchGeneric = false } = {}
): string {
	if (!contents?.contents) return '';
	return contents.contents
		.reduce((text: string, op: DeltaOp) => {
			if (isOpMention(op)) {
				const id = getMentionOpIdText(op);
				const label = getMentionOpLabelText(op);
				const control = getControlChar(op, tagChannelsAsSearchGeneric);
				const percent = control === '%' ? '%' : '';
				const formatted = `<${control}${id}|${percent}${escapeHtml(label)}>`;
				if (op.insert.length > label.length) {
					const parts: string[] = op.insert.split(label);
					if (parts.length > 1) {
						parts.shift();
						return text + parts.map(() => formatted).join('');
					}
				}
				return text + formatted;
			}
			if (isOpEmoji(op)) return text + getEmojiOpInsertText(op);
			// a slug's insert is its label, so fall back to the url it stands for
			if (typeof op.insert === 'string' && op.attributes?.slackslug)
				return text + (op.attributes.slackslug.url || op.attributes.slackslug.id);
			return text + op.insert;
		}, '')
		.replace(/\n$/, '');
}

const FORMAT_MENTION = new RegExp(
	`(?:<)[@|#%]((?:(?:U|W|S|C|G|Z|L|T)[A-Z0-9]{8,})|${getMentionBroadcastKeywords().join('|')}|UNVERIFIED)\\|([@|#%].*?)(?:>)`,
	'g'
);
const TRAILING_SPACES = /(^|\S)( +)(\n|$)/gm;
const CODE = /```[\s\S]*?```|`[^`\n]+`/g;

/** cleans message text: mentions become `<@U>`, `<#C|name>`, `<!here>`, `<!subteam^S|@handle>`, and `&`, `<`, `>` are escaped */
export function cleanMessageText(text: string, { isInternalMessage = false } = {}): string {
	if (!text) return '';
	const escapeUnverified = !isInternalMessage;
	const placeholders: string[] = [];
	const hold = (value: string) => {
		placeholders.push(value);
		return `\u0000${placeholders.length - 1}\u0000`;
	};
	let result = text.replace(CODE, (code) =>
		hold(code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'))
	);
	result = result.replace(FORMAT_MENTION, (match, id: string, label: string) => {
		const unescaped = label.replace(
			/&(amp|lt|gt|quot|#39);/g,
			(m, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e as string] ?? m
		);
		if (id.startsWith('BK')) return hold(`<!${id.replace(/^BK/, '')}>`);
		if (id === 'UNVERIFIED') return escapeUnverified ? escapeHtml(unescaped) : unescaped;
		if (id.charAt(0) === 'S') return hold(`<!subteam^${id}|${label}>`);
		if (/^(C|G|D|Z)[A-Z0-9]{8,}$/.test(id)) return hold(`<#${id}|${label.substr(1)}>`);
		if (id.charAt(0) === 'L' || id.charAt(0) === 'T') return match;
		return hold(`<@${id}>`);
	});
	result = result.replace(TRAILING_SPACES, '$1$3');
	if (escapeUnverified) result = result.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	result = result.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => placeholders[Number(i)]);
	return result.trim();
}
