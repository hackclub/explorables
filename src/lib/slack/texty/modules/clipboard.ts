import type { DeltaOp } from '../deltaOps';
import { linkifyOps } from '../linkify';
import type { Texty } from '../texty';

type ClipboardTexty = Pick<Texty, 'lastSelection' | 'setLastSelection' | 'insertContentsAtCursor'>;

export interface PlainClipboardOptions {
	texty?: ClipboardTexty;
	useWysiwyg?: boolean;
	onPaste?: (event: ClipboardEvent) => boolean;
	onPasted?: () => void;
}

const keptHtmlFormats = [
	'bold',
	'italic',
	'strike',
	'code',
	'link',
	'underline',
	'code-block',
	'list',
	'blockquote',
	'slackmention',
	'indent'
];

/** keeps only the formats the composer supports, capping list indent at 4 */
export function cleanStyleFromHtmlOps(ops: DeltaOp[]): DeltaOp[] {
	return ops.map((op) => {
		if (!op.attributes) return op;
		const kept = Object.fromEntries(Object.entries(op.attributes).filter(([key]) => keptHtmlFormats.includes(key)));
		if (typeof kept.indent === 'number' && kept.indent >= 5) kept.indent = 4;
		return Object.keys(kept).length ? { ...op, attributes: kept } : { insert: op.insert };
	});
}

function getStringifyAttribute(node: Element, name: string) {
	return node.getAttribute(`data-stringify-${name}`);
}

/** Slack's `getPlainClipboardModule`, cut down to html, plain text and slack/texty paste */
// biome-ignore lint: quill boundary
export function getPlainClipboardModule(Quill: any) {
	const Clipboard = Quill.import('modules/clipboard');
	const Delta = Quill.import('delta');
	return class PlainClipboard extends Clipboard {
		// biome-ignore lint: quill boundary
		declare quill: any;
		// biome-ignore lint: quill boundary
		declare container: any;
		declare options: PlainClipboardOptions;
		// biome-ignore lint: quill boundary
		declare addMatcher: (selector: string | number, matcher: (node: any, delta: any) => any) => void;
		// biome-ignore lint: quill boundary
		declare matchers: [string | number, (node: any, delta: any) => any][];

		// biome-ignore lint: quill boundary
		constructor(quill: any, options: PlainClipboardOptions) {
			super(quill, options);
			this.onCopy = this.onCopy.bind(this);
			this.matchers = this.matchers.filter(
				([selector, matcher]) => selector !== 'li' || matcher.name !== 'matchIndent'
			);
			quill.container.addEventListener('copy', this.onCopy);
			quill.container.addEventListener('cut', this.onCopy);
			this.addMatcher('img', () => new Delta());
			this.addMatcher('[data-stringify-ignore]', () => new Delta());
			this.addMatcher('[data-stringify-type="paragraph-break"]', () => new Delta().insert('\n\n'));
			// biome-ignore lint: quill boundary
			this.addMatcher('span', (node: HTMLElement, delta: any) => {
				const decoration = `${node.style.textDecorationLine} ${node.style.textDecoration}`;
				const underline = decoration.includes('underline');
				const strike = decoration.includes('line-through');
				return underline || strike ? delta.compose(new Delta().retain(delta.length(), { underline, strike })) : delta;
			});
			// biome-ignore lint: quill boundary
			this.addMatcher('[data-stringify-indent], li[data-stringify-border]', (node: Element, delta: any) => {
				if (!delta.ops.length) return delta;
				const indent = parseInt(getStringifyAttribute(node, 'indent') || '0', 10) || 0;
				return delta.compose(new Delta().retain(delta.length() - 1).retain(1, { indent }));
			});
			// biome-ignore lint: quill boundary
			this.addMatcher('[data-stringify-type="emoji"]', (node: Element, delta: any) => {
				const emoji = getStringifyAttribute(node, 'emoji');
				return emoji ? new Delta().insert({ slackemoji: { text: emoji } }) : delta;
			});
			// biome-ignore lint: quill boundary
			this.addMatcher('[data-stringify-type="mention"]', (node: Element, delta: any) => {
				const id = getStringifyAttribute(node, 'id');
				const label = getStringifyAttribute(node, 'label');
				return id && label
					? new Delta().insert(label, { slackmention: { id, label, mention: false, unverified: false } })
					: delta;
			});
			// biome-ignore lint: quill boundary
			this.addMatcher('[data-stringify-type="channel"]', (node: Element, delta: any) => {
				const id = node.getAttribute('data-channel-id');
				const label = node.getAttribute('data-channel-name') || node.textContent?.trim();
				return id && label?.startsWith('#')
					? new Delta().insert(label, { slackmention: { id, label, mention: false, unverified: false } })
					: delta;
			});
			// biome-ignore lint: quill boundary
			this.addMatcher('a', (node: HTMLAnchorElement, delta: any) => {
				// a pasted mention is already a mention, whatever its link
				if (['mention', 'channel'].includes(getStringifyAttribute(node, 'type') ?? '')) return delta;
				const href = getStringifyAttribute(node, 'link') || node.getAttribute('href') || '';
				let protocol = '';
				try {
					protocol = new URL(href).protocol.toLowerCase();
				} catch {}
				if (!protocol || protocol === 'javascript:') return new Delta().insert(node.textContent ?? '');
				return delta.compose(new Delta().retain(delta.length(), { link: href }));
			});
		}

		unload() {
			this.quill.container.removeEventListener('copy', this.onCopy);
			this.quill.container.removeEventListener('cut', this.onCopy);
		}

		/** writes plain text plus Slack's `slack/texty` delta, so pasting back into a composer keeps formats */
		onCopy(event: ClipboardEvent) {
			const range = this.quill.getSelection();
			if (!range || range.length === 0 || !event.clipboardData) return;
			event.preventDefault();
			event.stopPropagation();
			const contents = this.quill.getContents(range);
			const text = this.quill.getText(range.index, range.length);
			event.clipboardData.setData('text/plain', text);
			event.clipboardData.setData('slack/texty', JSON.stringify(contents));
			if (event.type === 'cut') {
				this.quill.deleteText(range.index, range.length, 'user');
				this.quill.setSelection(range.index);
			}
		}

		onPaste(event: ClipboardEvent) {
			if (event.defaultPrevented || !this.quill.isEnabled() || !this.quill.getSelection() || !event.clipboardData)
				return;
			if (this.options.onPaste?.(event)) return;
			const ops = this.getPastedOps(event.clipboardData);
			event.preventDefault();
			if (!ops?.length) return;
			this.insertPastedOps(ops);
			const urls = ops.map((op) => op.attributes?.link).filter((url): url is string => typeof url === 'string');
			if (urls.length) this.quill.getModule('slackslug')?.processSlugs({ urls });
			setTimeout(() => this.options.onPasted?.(), 0);
		}

		/** slack/texty first, then html (when wysiwyg and not in a code block), then linkified plain text */
		getPastedOps(data: DataTransfer): DeltaOp[] | null {
			const texty = data.getData('slack/texty');
			if (texty) {
				try {
					return JSON.parse(texty).ops;
				} catch {}
			}
			const formats = this.quill.getFormat();
			const inCode = !!formats['code-block'] || !!formats.code;
			const html = data.getData('slack/html') || data.getData('text/html');
			if (html && this.options.useWysiwyg !== false && !inCode) {
				const doc = new DOMParser().parseFromString(html, 'text/html');
				const delta = this.convert(doc.body.innerHTML);
				if (delta.length()) return cleanStyleFromHtmlOps(trimOps(delta.ops));
			}
			const text = (data.getData('text/plain') || data.getData('Text')).replace(/\r\n?/g, '\n');
			if (!text) return null;
			const ops: DeltaOp[] = [{ insert: text }];
			return inCode ? ops : linkifyOps(ops);
		}

		insertPastedOps(ops: DeltaOp[]) {
			const range = this.quill.getSelection(true);
			const texty = this.options.texty;
			if (texty) {
				texty.setLastSelection(range);
				texty.insertContentsAtCursor({ contents: ops }, true, 'user', {
					matchBlockFormat: this.options.useWysiwyg !== false
				});
				return;
			}
			const delta = new Delta().retain(range.index).delete(range.length).concat(new Delta(ops));
			this.quill.updateContents(delta, 'user');
			this.quill.setSelection(range.index + new Delta(ops).length(), 0, 'user');
		}
	};
}

function trimOps(ops: DeltaOp[]): DeltaOp[] {
	const result = ops.map((op) => ({ ...op }));
	while (result.length && typeof result[0].insert === 'string' && !result[0].attributes && !result[0].insert.trim())
		result.shift();
	const first = result[0];
	if (first && typeof first.insert === 'string' && !first.attributes) first.insert = first.insert.replace(/^\s+/, '');
	const last = result[result.length - 1];
	if (last && last.insert === '\n' && !last.attributes) result.pop();
	return result;
}
