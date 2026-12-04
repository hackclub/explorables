import Quill from '../../vendor/quill.js';

const Delta = Quill.import('delta');

export interface SlackMentionValue {
	id: string;
	label: string;
	mention: boolean;
	unverified: boolean;
}

export type Op = { insert?: any; retain?: number; delete?: number; attributes?: Record<string, any> };

export const isOpInsert = (op: Op | undefined): op is Op => !!op && 'insert' in op && op.insert !== undefined;
export const isOpStringInsert = (op: Op | undefined) => isOpInsert(op) && typeof op.insert === 'string';
export const isOpMention = (op: Op | undefined) => isOpStringInsert(op) && !!op!.attributes?.slackmention;
export const hasMentionAttribute = (op: Op | undefined) =>
	isOpInsert(op) && !!op.insert && !!op.attributes?.slackmention;
export const isOpEmoji = (op: Op | undefined) =>
	isOpInsert(op) && typeof op.insert === 'object' && !!op.insert?.slackemoji;
export const isOpRetain = (op: Op | undefined) => !!op && typeof op.retain === 'number';
export const isOpDelete = (op: Op | undefined) => !!op && typeof op.delete === 'number';
export const isOpTextItem = (op: Op | undefined) => isOpStringInsert(op) && !op!.attributes?.slackslug;

export function getOpLength(op: Op | undefined): number {
	return !op ? 0 : isOpStringInsert(op) ? op.insert.length : 1;
}

/** text of ops with each embed as `embedReplacement` */
export function getTextFromOps(ops: Op[] | undefined, embedReplacement = ' '): string {
	let text = '';
	for (const op of ops ?? []) {
		if (!isOpInsert(op)) continue;
		text += typeof op.insert === 'string' ? op.insert : embedReplacement;
	}
	return text;
}

export function getDeltaSubStr(delta: any, start: number, length: number): string {
	return getTextFromOps(delta ? delta.ops : []).substr(start, length);
}

export function isDeltaFormattingOnly(delta: any): boolean {
	if (!delta || !delta.length()) return false;
	return delta.ops.every(isOpRetain);
}

const BROADCAST_KEYWORD_IDS = ['BKeveryone', 'BKchannel', 'BKhere', 'BKgroup'];

/** slack's makeSlackmention: `mention` marks ids that would notify the current user */
export function makeSlackmention(id: string, label: string, highlightIds: readonly string[] = []): SlackMentionValue {
	const unverified = id === 'UNVERIFIED';
	const mention = !unverified && !!id && (BROADCAST_KEYWORD_IDS.includes(id) || highlightIds.includes(id));
	return { id: id || '', label: label || '', mention, unverified };
}

function isOpMentionAndInvalid(op: Op): boolean {
	if (!isOpMention(op)) return false;
	return op.insert.normalize('NFC') !== String(op.attributes!.slackmention.label ?? '').normalize('NFC');
}

function mentionLabel(op: Op): string {
	return op.attributes?.slackmention?.label ?? '';
}

function isOpMentionWithAppendedText(op: Op): boolean {
	const label = mentionLabel(op);
	return (
		isOpMention(op) &&
		!!op.attributes!.slackmention.id &&
		!!label &&
		op.insert.length > label.length &&
		op.insert.startsWith(label)
	);
}

function isOpMentionWithPrependedText(op: Op): boolean {
	const label = mentionLabel(op);
	return (
		isOpMention(op) &&
		!!op.attributes!.slackmention.id &&
		!!label &&
		op.insert.length > label.length &&
		op.insert.endsWith(label)
	);
}

/** a delta that unformats mentions whose text no longer matches their label */
export function buildUnformatBrokenMentionsChanges(contents: any): any {
	const changes = new Delta();
	let position = 0;
	let consumed = 0;
	contents.forEach((op: Op) => {
		let start = position;
		const length = getOpLength(op);
		position += length;
		if (
			(!isOpMention(op) && !hasMentionAttribute(op)) ||
			(isOpMention(op) && !isOpMentionAndInvalid(op)) ||
			!isOpInsert(op)
		)
			return;
		const attributes = { ...op.attributes, slackmention: null };
		if (isOpEmoji(op)) {
			changes
				.retain(start - consumed)
				.delete(length)
				.insert({ slackemoji: op.insert.slackemoji }, attributes);
		} else if (isOpMentionWithAppendedText(op)) {
			const label = mentionLabel(op);
			start += label.length;
			changes.retain(start - consumed);
			let rest = getDeltaSubStr(contents, start, length - label.length);
			while (rest.length >= label.length && rest.length && rest.startsWith(label)) {
				changes.delete(label.length).insert(label, op.attributes);
				rest = rest.slice(label.length);
			}
			if (rest.length) changes.delete(rest.length).insert(rest, attributes);
		} else if (isOpMentionWithPrependedText(op)) {
			let text = getDeltaSubStr(contents, start, length).replace(/\n$/, '');
			const deleteLength = text.length;
			const label = mentionLabel(op);
			let repeats = 0;
			while (text.length > label.length && text.endsWith(label)) {
				repeats += 1;
				text = text.slice(0, text.length - label.length);
			}
			changes
				.retain(start - consumed)
				.delete(deleteLength)
				.insert(text);
			for (let i = 0; i < repeats; i++) changes.insert(label, op.attributes);
		} else {
			changes
				.retain(start - consumed)
				.delete(length)
				.insert(getDeltaSubStr(contents, start, length), attributes);
		}
		consumed = position;
	});
	return changes;
}

const handleSlugOrMention = (_node: Node, delta: any) => {
	const op = delta.ops[0];
	return isOpMentionAndInvalid(op) ? new Delta().insert(op.insert) : delta;
};

const maybeHandleSpaces = (node: Node, delta: any) =>
	delta.length() === 0 && (node.textContent ?? '').length > 0 && /^ +$/.test(node.textContent ?? '')
		? new Delta().insert(node.textContent)
		: delta;

const hasBackgroundAttr = (op: Op) => isOpInsert(op) && !!op.attributes && 'background' in op.attributes;

/** Slack's `slackmention` module: keeps mention blots honest after edits and pastes */
export function getSlackMentionModule(QuillClass: any) {
	const Module = QuillClass.import('core/module');
	return class SlackMentionModule extends Module {
		declare quill: any;
		declare options: any;
		fixMultipleBrokenMentionsAttempt = false;

		constructor(quill: any, options: any) {
			super(quill, options);
			this.options = { ...options };
			this.onTextChange = this.onTextChange.bind(this);
			this.listen();
		}

		listen() {
			this.quill.on('text-change', this.onTextChange);
			this.quill.clipboard.addMatcher('.c-member_slug', handleSlugOrMention);
			this.quill.clipboard.addMatcher('ts-mention', handleSlugOrMention);
			this.quill.clipboard.addMatcher(Node.TEXT_NODE, maybeHandleSpaces);
		}

		onTextChange(delta: any) {
			if (isDeltaFormattingOnly(delta)) return;
			if (!this.fixMultipleBrokenMentionsAttempt) this.fixMultipleBrokenMentions(delta);
			this.fixLeakingMentions();
		}

		buildTextChangeDelta(contents: any) {
			return buildUnformatBrokenMentionsChanges(contents);
		}

		fixMultipleBrokenMentions(delta: any) {
			const contents = this.quill.getContents();
			const mentions = (delta?.ops as Op[])
				.filter((op) => isOpInsert(op) && hasMentionAttribute(op))
				.map((op) => op.attributes?.slackmention)
				.filter((value) => value != null);
			if (!mentions.length || this.fixMultipleBrokenMentionsAttempt) return;
			let repeats = 0;
			let previous = mentions[0];
			for (let i = 1; i < mentions.length; i++) {
				const current = mentions[i];
				if (current.label === previous.label) repeats += 1;
				if (current.label !== previous.label) repeats = 0;
				if (repeats >= 2) {
					this.quill.setContents(contents);
					this.fixMultipleBrokenMentionsAttempt = false;
					return;
				}
				previous = current;
				this.fixMultipleBrokenMentionsAttempt = true;
			}
		}

		fixLeakingMentions() {
			if (!this.quill.getContents().filter(hasBackgroundAttr).length) return;
			setTimeout(() => {
				const ops = this.quill
					.getContents()
					.map((op: Op) => (hasBackgroundAttr(op) ? { ...op, attributes: undefined } : op));
				const selection = this.quill.getSelection();
				this.quill.setContents({ ops }, 'silent');
				if (selection) this.quill.setSelection(selection);
			}, 0);
		}
	};
}
