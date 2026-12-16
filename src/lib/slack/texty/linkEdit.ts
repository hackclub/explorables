import { detectEmails } from './linkify';

/** Slack's `normalizeLinkUrl`, without the workflow-token branch */
export function normalizeLinkUrl(url: string | undefined): string {
	const trimmed = url ? url.trim().replace(/ /g, '%20') : '';
	if (!trimmed) return '';
	const emails = detectEmails(trimmed);
	if (emails.length === 1 && emails[0].text === trimmed) return `mailto:${trimmed}`;
	if (/^[a-zA-Z]{0,63}:(\/\/)?./.test(trimmed)) return trimmed;
	return trimmed.startsWith('//') ? `http:${trimmed}` : `http://${trimmed}`;
}

export function isLinkUrlValid(url: string | undefined): boolean {
	return !/^(?:javascript|about):/i.test((url ?? '').trim());
}

/** applies a link dialog save to `range`: replaces the text when changed or collapsed, else formats the range */
// biome-ignore lint: quill boundary
export function saveLink(
	quill: any,
	range: { index: number; length: number },
	{ didTextChange, text, url }: { didTextChange: boolean; text: string; url: string }
) {
	const Delta = quill.constructor.import('delta');
	const change = new Delta();
	let cursor = range.index + text.length;
	if (range.index > 0) change.retain(range.index);
	if (didTextChange || !(range.length > 0)) {
		const { slackmention: _m, link: _l, ...formats } = quill.getFormat(range) ?? {};
		if (range.length) change.delete(range.length);
		change.insert(text, { ...formats, link: url, unlink: false });
	} else {
		change.retain(range.length, { link: url, slackmention: false, unlink: false });
	}
	if (range.length === 0) {
		change.insert(' ');
		cursor += 1;
	}
	const linkModule = quill.getModule('slacklink');
	if (linkModule) linkModule.skipNextTextChange = true;
	quill.updateContents(change, 'user');
	quill.setSelection(cursor, 0);
	quill.focus();
}

/** removes the link from `range`, or replaces the range with `text`, marked `unlink` so autolinking leaves it alone */
// biome-ignore lint: quill boundary
export function removeLink(quill: any, range: { index: number; length: number }, text?: string) {
	if (text) {
		const Delta = quill.constructor.import('delta');
		quill.updateContents(new Delta().retain(range.index).delete(range.length).insert(text, { unlink: true }), 'user');
		quill.setSelection(range.index + text.length, 0);
		return;
	}
	quill.formatText(range.index, range.length, { link: false, unlink: true }, 'user');
	quill.setSelection(range.index + range.length, 0);
}
