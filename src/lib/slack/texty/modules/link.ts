import { detectLinks, isOpAutolink, isOpLink, isPhoneNumberLabelOfTelUrl, type TextOp } from '../linkify';

export interface SlackLinkOptions {
	linkifyOnSpace?: boolean;
	isGoLinksEnabled?: boolean;
}

interface KeyboardContext {
	prefix: string;
	format?: Record<string, unknown>;
}

/** an autolink whose text may keep growing as the user types (url, mailto or tel label) */
export function isExtendableAutolink(op: TextOp | undefined): boolean {
	if (!isOpLink(op)) return false;
	if (isOpAutolink(op)) return true;
	const { link } = op.attributes;
	return link === `mailto:${op.insert}` || isPhoneNumberLabelOfTelUrl(op.insert, link);
}

function removeFormatFromRange(quill: any, index: number, length: number, format: string) {
	const formats = quill.getFormat(index, length);
	if (formats?.[format]) {
		formats[format] = null;
		quill.formatText(index, length, formats);
	}
}

/** Slack's `getSlackLinkModule`: turns the url before the cursor into a link on space or enter */
// biome-ignore lint: quill boundary
export function getSlackLinkModule(Quill: any) {
	const Module = Quill.import('core/module');
	const Link = Quill.import('formats/link');
	return class SlackLinkModule extends Module {
		skipNextTextChange = false;
		// biome-ignore lint: quill boundary
		declare quill: any;
		declare options: SlackLinkOptions;

		// biome-ignore lint: quill boundary
		constructor(quill: any, options: SlackLinkOptions) {
			super(quill, options);
			this.maybeLinkify = this.maybeLinkify.bind(this);
			Link.sanitize = (url: string) => url;
			this.listen();
		}

		listen() {
			if (!this.options.linkifyOnSpace)
				this.quill.keyboard.addBinding({ key: ' ', shiftKey: null, collapsed: true }, this.maybeLinkify);
		}

		onEnter(
			event: KeyboardEvent,
			{
				range,
				context,
				shouldInsertNewline
			}: {
				range?: { index: number; length: number };
				context: KeyboardContext;
				shouldInsertNewline: (e: KeyboardEvent) => boolean;
			}
		) {
			if (!range || range.length > 0 || !shouldInsertNewline(event)) return false;
			const format = this.quill.getFormat(range);
			const nextFormat = this.quill.getFormat(range.index + 1);
			const lineOffset = this.quill.getLine(range.index)[1];
			if (
				format.link &&
				nextFormat.link &&
				format.link === nextFormat.link &&
				lineOffset !== 0 &&
				context.prefix.trim().length !== 0
			) {
				const [leaf, offset] = this.quill.getLeaf(range.index);
				if (leaf.text) removeFormatFromRange(this.quill, range.index - offset, leaf.domNode.length, 'link');
			} else {
				this.maybeLinkify(range, context);
			}
			return false;
		}

		/** links the last word of `context.prefix` when it is a url; returns true so the key still types */
		maybeLinkify(range: { index: number }, context?: KeyboardContext) {
			if (!context || context.format?.['code-block']) return true;
			const lastSpace = context.prefix.lastIndexOf(' ');
			const word = lastSpace !== -1 ? context.prefix.substr(lastSpace + 1) : context.prefix;
			const matches = detectLinks({ input: word });
			const last = matches[matches.length - 1];
			if (!last) return true;
			const index = range.index - word.length + last.offset;
			const formats = this.quill.getFormat(index, last.text.length);
			if (formats?.link || formats?.code) return true;
			this.quill.formatText(index, last.text.length, 'link', last.url, 'user');
			return true;
		}

		/** textchangequeue hook: after a typed space, links the url right before it */
		// biome-ignore lint: quill boundary
		buildTextChangeDelta(
			contents: any,
			{
				isSpaceInsertion,
				useWysiwyg,
				usePlainTextMode,
				range
			}: {
				isSpaceInsertion?: boolean;
				useWysiwyg?: boolean;
				usePlainTextMode?: boolean;
				range?: { index: number } | null;
			} = {}
		) {
			if (this.skipNextTextChange) {
				this.skipNextTextChange = false;
				return undefined;
			}
			if (!contents || !isSpaceInsertion || !useWysiwyg || usePlainTextMode || !range) return undefined;
			const end = range.index - 1;
			const text: string = this.quill.getText(0, end);
			const lineStart = Math.max(text.lastIndexOf('\n'), text.lastIndexOf(' ')) + 1;
			const word = text.slice(lineStart);
			const match = detectLinks({ input: word }).pop();
			if (!match || match.offset + match.text.length !== word.length) return undefined;
			const index = lineStart + match.offset;
			const formats = this.quill.getFormat(index, match.text.length);
			if (formats?.link || formats?.code || formats?.['code-block']) return undefined;
			const Delta = Quill.import('delta');
			return new Delta().retain(index).retain(match.text.length, { link: match.url });
		}
	};
}
