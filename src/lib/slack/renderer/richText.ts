// slack's rich text pre-pass: jumbomoji, link merging, code caps, spaces, edited label, list nesting

import type { RichTextElement, RichTextInline, TextStyle } from '../shared/types';
import { safeCount } from './safe';

export type NodeStyle = TextStyle & { noLeftCap?: boolean; noRightCap?: boolean };
export type InlineNode =
	| (RichTextInline & { style?: NodeStyle; isJumbomoji?: boolean; rawLineBreaks?: boolean; elements?: InlineNode[] })
	| { type: '_edited_label'; editedTs: string; omitWhitespace: boolean };
export interface BlockNode {
	type: string;
	elements?: (InlineNode | BlockNode)[];
	style?: 'bullet' | 'ordered';
	indent?: number;
	offset?: number;
	border?: number;
	level?: number;
	language?: string;
	noBorderTopCap?: boolean;
	noBorderBottomCap?: boolean;
}
type AnyNode = InlineNode | BlockNode;

const clone = <T>(value: T): T => structuredClone(value);
const isList = (e?: AnyNode): boolean => e?.type === 'rich_text_list';
const isQuote = (e?: AnyNode) => e?.type === 'rich_text_quote';
const isSection = (e?: AnyNode) => e?.type === 'rich_text_section';
const isEmoji = (e?: AnyNode) => e?.type === 'emoji';
const nonSpaceLength = (e: AnyNode) => (e.type === 'text' ? (e as { text: string }).text.trim().length : 0);

/** applies `fn` to each top-level element, and to each item of a list */
function mapChunks(elements: BlockNode[], fn: (e: BlockNode) => BlockNode): BlockNode[] {
	return elements.map((e) => (isList(e) ? { ...e, elements: (e.elements as BlockNode[]).map(fn) } : fn(e)));
}

function markJumbomoji(elements: BlockNode[]): BlockNode[] {
	const only = elements.length === 1 ? elements[0] : undefined;
	if (!only || !isSection(only) || !only.elements?.length) return elements;
	const kept: AnyNode[] = [];
	let count = 0;
	for (const child of only.elements) {
		const e = clone(child) as InlineNode;
		const valid = isEmoji(e) || (e.type === 'text' && nonSpaceLength(e) === 0);
		if (!valid) return elements;
		if (isEmoji(e)) {
			(e as { isJumbomoji?: boolean }).isJumbomoji = true;
			if (++count > 23) return elements;
		}
		kept.push(e);
	}
	return [{ type: 'rich_text_section', elements: kept }];
}

function combineIdenticalLinks(chunk: BlockNode): BlockNode {
	if (!chunk.elements?.length) return chunk;
	const out: AnyNode[] = [];
	let prev: any;
	for (const raw of chunk.elements) {
		const e: any = raw.type === 'link' ? clone(raw) : raw;
		if (prev?.type === 'link' && e.type === 'link' && prev.url === e.url) {
			if (!prev.elements) {
				prev.elements = [{ type: 'text', text: prev.text || '', style: prev.style }];
				delete prev.style;
				delete prev.text;
			}
			prev.elements.push({ type: 'text', text: e.text || '', style: e.style });
			continue;
		}
		out.push(e);
		prev = e;
	}
	return { ...chunk, elements: out };
}

function decorateInlineCode(chunk: BlockNode): BlockNode {
	if (!chunk.elements?.length) return chunk;
	let prev: any = null;
	const isCode = (e: any) => !!e?.style?.code;
	return {
		...chunk,
		elements: chunk.elements.map((raw) => {
			const e: any = isCode(raw) ? clone(raw) : raw;
			if (isCode(prev) && isCode(e)) {
				prev.style.noRightCap = true;
				e.style.noLeftCap = true;
			}
			prev = e;
			return e;
		})
	};
}

function convertConsecutiveSpaces(elements: BlockNode[]): BlockNode[] {
	return elements.map((e) => {
		if (isList(e)) return { ...e, elements: convertConsecutiveSpaces(e.elements as BlockNode[]) };
		if (!(isSection(e) || isQuote(e)) || !Array.isArray(e.elements)) return e;
		return {
			...e,
			elements: e.elements.map((child: any, i) => {
				if (child.type !== 'text' || child.style?.code) return child;
				let text: string = child.text || '';
				if (i === 0) text = text.replace(/^ +/g, (s) => ' '.repeat(s.length));
				text = text.replace(/(\n)( +)/g, (_s, nl, sp) => nl + ' '.repeat(sp.length));
				text = text.replace(/( +)( )/g, (_s, run, last) => ' '.repeat(run.length) + last);
				return { ...child, text };
			})
		};
	});
}

function convertTabs(elements: BlockNode[]): BlockNode[] {
	return elements.map((e) => {
		if (isList(e)) return { ...e, elements: convertTabs(e.elements as BlockNode[]) };
		if (!(isSection(e) || isQuote(e)) || !e.elements) return e;
		return {
			...e,
			elements: e.elements.flatMap((child: any) =>
				child.type !== 'text' || child.style?.code || !child.text?.includes('\t')
					? [child]
					: child.text
							.split(/(\t)/)
							.filter(Boolean)
							.map((part: string) => (part === '\t' ? { type: 'text', text: '\t' } : { ...child, text: part }))
			)
		};
	});
}

const hasBorder = (e?: AnyNode) =>
	!!e && (isList(e) || isQuote(e) || e.type === 'rich_text_preformatted') && ((e as BlockNode).border ?? 0) > 0;
const isEmptyLine = (e?: AnyNode) =>
	isSection(e) && (e as any).elements?.[0]?.type === 'text' && (e as any).elements[0].text === '\n';

function decorateQuotedObjects(elements: BlockNode[]): BlockNode[] {
	return elements.map((original, i) => {
		const e = clone(original);
		const prev = elements[i - 1];
		const next = elements[i + 1];
		const quoted = (x?: AnyNode) => hasBorder(x) || isQuote(x);
		if (!(isList(e) || isQuote(e))) return e;
		if ((!prev || !hasBorder(prev)) && hasBorder(e) && hasBorder(next)) {
			e.noBorderBottomCap = true;
			if (quoted(prev) && quoted(e)) e.noBorderTopCap = true;
		} else if (quoted(prev) && quoted(e) && !isEmptyLine(prev)) {
			if (prev?.elements?.length) e.noBorderTopCap = true;
			if (quoted(next)) e.noBorderBottomCap = true;
		}
		return e;
	});
}

function insertEditedLabel(elements: BlockNode[], editedTs: string): BlockNode[] {
	const out = clone(elements);
	const last = out[out.length - 1];
	if (isSection(last) && last.elements) last.elements.push({ type: '_edited_label', editedTs, omitWhitespace: false });
	else out.push({ type: 'rich_text_section', elements: [{ type: '_edited_label', editedTs, omitWhitespace: true }] });
	return out;
}

const isNestableList = (e?: AnyNode): e is BlockNode =>
	e?.type === 'rich_text_list' && ((e as BlockNode).style === 'ordered' || (e as BlockNode).style === 'bullet');

function listBoundaries(elements: BlockNode[]): [number, number][] {
	let start: number | null = null;
	const bounds: [number, number][] = [];
	elements.forEach((e, i) => {
		const prev = elements[i - 1];
		const nestable = isNestableList(e);
		const styleSwitch = isNestableList(prev) && nestable && prev.indent === e.indent && prev.style !== e.style;
		if (start === null && nestable) start = i;
		else if (start !== null && styleSwitch) {
			bounds.push([start, i]);
			start = i;
		} else if (start !== null && !nestable) {
			bounds.push([start, i]);
			start = null;
		}
		if (start !== null && nestable && i === elements.length - 1) {
			bounds.push([start, i + 1]);
			start = null;
		}
	});
	return bounds;
}

function isLogicalList(lists: BlockNode[]): boolean {
	if ((lists[0].indent || 0) !== 0) return false;
	let indent = 0;
	for (const l of lists.slice(1)) {
		if ((l.indent || 0) > indent + 1) return false;
		indent = l.indent || 0;
	}
	return true;
}

/** nests consecutive list elements by indent, as slack draws them: one list with sub-lists inside items */
function nestLists(elements: BlockNode[]): BlockNode[] {
	const out = clone(elements);
	for (const [from, to] of listBoundaries(elements).reverse()) {
		const lists = clone(elements.slice(from, to));
		if (!isLogicalList(lists)) continue;
		const root: BlockNode = { ...lists[0], elements: [] };
		const parents = new Map<number, BlockNode>();
		for (const list of lists) {
			const indent = list.indent || 0;
			parents.set(indent, list);
			if (indent === 0) root.elements!.push(...(list.elements ?? []));
			else {
				if (list.border) list.border = 0;
				const parent = parents.get(indent - 1);
				const lastChild = parent?.elements?.[parent.elements.length - 1] as BlockNode | undefined;
				if (lastChild && isList(lastChild) && (lastChild.indent || 0) === indent)
					lastChild.elements!.push(...(list.elements ?? []));
				else parent?.elements?.push(list);
			}
			parents.set(indent, list.elements![list.elements!.length - 1] as BlockNode);
		}
		out.splice(from, to - from, root);
	}
	return out;
}

const isNestedInQuote = (e?: AnyNode) => hasBorder(e);
const isOuterQuoteLine = (e?: AnyNode) => isQuote(e) && !(e as BlockNode).border;

function groupQuotedElements(elements: BlockNode[]): BlockNode[] {
	if (!elements.some(isNestedInQuote)) return elements;
	const runs: { quoted: boolean; elements: BlockNode[] }[] = [];
	for (const e of elements) {
		const quoted = isNestedInQuote(e) || isOuterQuoteLine(e);
		const last = runs[runs.length - 1];
		if (last && last.quoted === quoted) last.elements.push(e);
		else runs.push({ quoted, elements: [e] });
	}
	return runs.flatMap((run) =>
		run.quoted && run.elements.some(isNestedInQuote)
			? [
					{
						type: '_quote_group',
						elements: run.elements.map((e) => (isOuterQuoteLine(e) ? { ...e, type: 'rich_text_section' } : e))
					}
				]
			: run.elements
	);
}

/** prepares a rich_text block's elements for drawing like slack */
const COUNTS = ['indent', 'offset', 'border', 'level'] as const;

/** a copy with every list indent, offset, border and header level a small whole number or gone, since they reach attributes and styles */
function cleanCounts(nodes: unknown): BlockNode[] {
	if (!Array.isArray(nodes)) return [];
	return nodes
		.filter((node): node is BlockNode => Boolean(node) && typeof node === 'object')
		.map((node) => {
			const clean: BlockNode = { ...node };
			for (const key of COUNTS) {
				if (key in clean) {
					const count = safeCount(clean[key], key === 'offset' ? 1_000_000 : 1000);
					if (count === undefined) delete clean[key];
					else clean[key] = count;
				}
			}
			if ('elements' in clean) clean.elements = cleanCounts(clean.elements);
			return clean;
		});
}

export function prepareRichText(
	elements: RichTextElement[],
	{ jumbomoji = true, editedTs }: { jumbomoji?: boolean; editedTs?: string } = {}
): BlockNode[] {
	let nodes = cleanCounts(elements);
	if (jumbomoji) nodes = markJumbomoji(nodes);
	nodes = mapChunks(nodes, combineIdenticalLinks);
	nodes = mapChunks(nodes, decorateInlineCode);
	nodes = decorateQuotedObjects(convertConsecutiveSpaces(nodes));
	nodes = convertTabs(nodes);
	nodes = nodes.map((e) =>
		e.type === 'rich_text_preformatted'
			? { ...e, elements: e.elements?.map((t) => (t.type === 'text' ? { ...t, rawLineBreaks: true } : t)) }
			: e
	);
	if (editedTs) nodes = insertEditedLabel(nodes, editedTs);
	return groupQuotedElements(nestLists(nodes));
}

/** the `start` number and counter reset of an ordered list with an offset */
export function listStart(list: BlockNode): { start?: number; counterReset?: string } {
	const offset = safeCount(list.offset, 1_000_000);
	if (offset === undefined) return {};
	return { start: offset + 1, counterReset: `list-${safeCount(list.indent) ?? 0} ${offset}` };
}

/** splits text into runs, line breaks ("\n") and paragraph breaks (blank lines), like slack */
export function splitTextBreaks(text: string, firstInSection: boolean): (string | { br: 'line' | 'paragraph' })[] {
	if (!text.includes('\n')) return [text];
	if (firstInSection && text.startsWith('\n')) text = `\n${text}`;
	const out: (string | { br: 'line' | 'paragraph' })[] = [];
	const re = /(?:\n[ \t ]*)+\n|\n/g;
	let last = 0;
	for (const m of text.matchAll(re)) {
		if (m.index > last) out.push(text.slice(last, m.index));
		const count = (m[0].match(/\n/g) ?? []).length;
		if (count === 1) out.push({ br: 'line' });
		else for (let i = 0; i < count - 1; i++) out.push({ br: 'paragraph' });
		last = m.index + m[0].length;
	}
	if (last < text.length) out.push(text.slice(last));
	return out;
}
