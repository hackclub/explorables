import type { SlackDirectory } from '../shared/directory';
import { getStandardEmoji, searchStandardEmoji } from '../shared/emoji';
import type { AutoSlugOptions, AutoSlugResult } from './modules/autoSlug';
import { makeSlackmention } from './modules/mention';
import type { MenuAnchor, TabCompleteInsertData, TabCompleteMatch, TabCompleteOptions } from './modules/tabComplete';

const SEPARATORS = /[- _'.’​()/／]/gu;
const deburr = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '');

/** slack's normalizeStringForMatching without the cyrillic transliteration */
export function normalizeForMatching(text = ''): string {
	const trimmed = text.trim();
	return trimmed ? deburr(trimmed.toLocaleLowerCase()).replace(/\s+/g, ' ') : '';
}

interface LetterNode {
	letter: string;
	ignored: boolean;
	next: LetterNode | null;
	jumps: LetterNode[];
	visited: boolean;
	index: number;
}
interface QueryNode {
	letter: string;
	isSeparator: boolean;
	next: QueryNode | null;
}
interface Hit {
	count: number;
	next?: Hit | null;
}

/** slack's FuzzyMatcher: 0 is a prefix match on word boundaries, higher is worse, Infinity is no match */
export class FuzzyMatcher {
	readonly normalizedQuery: string;
	private readonly queryNode: QueryNode | null;
	private readonly queryNoSeparators: string;

	constructor(
		query: string,
		readonly fuzzyLimit = 3
	) {
		this.normalizedQuery = normalizeForMatching(query);
		const letters = this.normalizedQuery.split('').slice(0, 1024);
		this.queryNode = letters.reduceRight<QueryNode | null>(
			(next, letter, i) => ({
				letter,
				isSeparator: !!letter.match(SEPARATORS) && (i !== 0 || letters.length > 1),
				next
			}),
			null
		);
		this.queryNoSeparators = this.normalizedQuery.replace(SEPARATORS, '');
	}

	normalizeAndScore(text: string): number {
		const normalized = normalizeForMatching(text);
		return normalized === this.normalizedQuery ? 0 : this.score(normalized);
	}

	score(text: string): number {
		if (!text || !this.queryNode) return Infinity;
		if (this.queryNoSeparators.length > text.replace(SEPARATORS, '').length) return Infinity;
		for (let node: QueryNode | null = this.queryNode; node; node = node.next)
			if (!node.isSeparator && !text.includes(node.letter)) return Infinity;
		const graph = FuzzyMatcher.lettersToGraph(text);
		if (!graph) return Infinity;
		let hit = FuzzyMatcher.search(graph, this.queryNode, 0);
		if (!hit)
			hit = graph.jumps.reduce<Hit | null>(
				(found, jump) => found || (jump === graph ? null : FuzzyMatcher.search(jump, this.queryNode!, 1)),
				null
			);
		if (!hit) return Infinity;
		let count = 0;
		for (let h: Hit | null | undefined = hit; h; h = h.next) count += h.count;
		return count > this.fuzzyLimit ? Infinity : count;
	}

	private static lettersToGraph(text: string): LetterNode | null {
		const jumps: LetterNode[] = [];
		let first: LetterNode | null = null;
		let previous: LetterNode | null = null;
		text.split('').forEach((letter, index) => {
			const node: LetterNode = {
				letter,
				ignored: !!letter.match(SEPARATORS),
				next: null,
				jumps,
				visited: false,
				index
			};
			if (!node.ignored && (!previous || previous.ignored) && jumps.length < 5) jumps.push(node);
			if (previous) previous.next = node;
			else first = node;
			previous = node;
		});
		return first;
	}

	private static search(node: LetterNode | null, query: QueryNode | null, count: number): Hit | null {
		if (!node || !query || node.visited || !(node.letter === query.letter || (node.ignored && query.isSeparator)))
			return null;
		const hit: Hit = { count };
		if (!query.next) return hit;
		node.visited = true;
		let rest = FuzzyMatcher.search(node.next, query.next, 0);
		let afterSeparators: QueryNode = query.next;
		while (afterSeparators.isSeparator && afterSeparators.next) afterSeparators = afterSeparators.next;
		if (!rest)
			rest = node.jumps.reduce<Hit | null>(
				(found, jump) =>
					found || (jump.visited || jump === node ? null : FuzzyMatcher.search(jump, afterSeparators, 1)),
				null
			);
		node.visited = false;
		if (!rest) return null;
		hit.next = rest;
		return hit;
	}
}

/** slack's PositionAwareFuzzyMatcher: n-gram cosine similarity, used for the fuzzy bonus */
function similarity(query: string, candidate: string): number {
	if (!query || !candidate) return 0;
	const frequencies = (text: string, stripDashes: boolean) => {
		let chars = text.replace(/\s+?/g, '').toLowerCase();
		if (stripDashes) chars = chars.replace(/[-_]/g, '');
		const letters = Array.from(chars);
		const grams = new Map<string, number>();
		for (let n = 2; n <= 3; n++)
			for (let i = 0; i <= letters.length - n; i++) {
				const gram = letters.slice(i, i + n).join('');
				grams.set(gram, (grams.get(gram) ?? 0) + 1 / (i + 1));
			}
		return grams;
	};
	const a = frequencies(query, false);
	const b = frequencies(candidate, !/[-_]/.test(query));
	let dot = 0,
		na = 0,
		nb = 0;
	for (const key of new Set([...a.keys(), ...b.keys()])) {
		const x = a.get(key) ?? 0,
			y = b.get(key) ?? 0;
		dot += x * y;
		na += x * x;
		nb += y * y;
	}
	return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}

export type CompleterType = 'member' | 'channel' | 'emoji';

export interface AutocompleteItem {
	id: string;
	name: string;
	realName?: string;
	handle?: string;
	avatarUrl?: string;
	isBot?: boolean;
	isPrivate?: boolean;
	is_usergroup?: boolean;
	is_broadcast_keyword?: boolean;
	description?: string;
	/** emoji image url, or skin variations present */
	url?: string;
	hasSkinTones?: boolean;
}

export interface AutocompleteResult {
	item: AutocompleteItem;
	score: number;
	isExactMatch?: boolean;
	isEmojiExactMatch?: boolean;
	emojiMatchIndices?: number[];
}

export interface AutocompleteState {
	isOpen: boolean;
	type: CompleterType | null;
	results: AutocompleteResult[];
	selectedIndex: number | undefined;
	matchText: string | undefined;
	anchor: MenuAnchor | undefined;
}

export interface AutocompleteOptions {
	/** ids whose mentions notify the current user: their own id and usergroups */
	highlightIds?: string[];
	/** offer @here, @channel and @everyone */
	enableBroadcastKeywords?: boolean;
	userSkinTone?: number;
	limit?: number;
}

const BROADCAST_KEYWORDS: AutocompleteItem[] = [
	{
		id: 'BKhere',
		name: 'here',
		description: 'Notify every online member in this channel.',
		is_broadcast_keyword: true
	},
	{ id: 'BKchannel', name: 'channel', description: 'Notify everyone in this channel.', is_broadcast_keyword: true },
	{ id: 'BKeveryone', name: 'everyone', description: 'Notify everyone in your workspace.', is_broadcast_keyword: true }
];

const MEMBER_MATCH_RX = /(^|\n|.)?((?:@|＠)([^\n@＠]*))$/i;
const CHANNEL_MATCH_RX = /(^|\n|.)([#＃][^~`!@#＃$%^&*()+=[\]{}\\|;:'",.<>/?\s]*)$/i;
const EMOJI_MATCH_RX = /(^|\s|\S)([:|：][^~@#$%^&*()=[\]{}\\|!?`;:：",.<>/\s]*)$/i;
const EMOTICON_ONLY =
	/^(?::o\)|<\/3|=\)|=-\)|:D|:-D|:>|:->|:\||:-\||:\\|:-\\|:\/|:-\/|:\*|:-\*|:p|:-p|:P|:-P|:b|:-b|:\(|:-\(|:o|:-o|:O|:-O|:\)|:-\))$/;
const isWordChar = (char: string) => !!char && /[\p{L}\p{N}_]/u.test(char);

/** slack's member completer getMatch */
export function getMemberMatch(text: string): TabCompleteMatch | null {
	let found: TabCompleteMatch | null = null;
	text.replace(MEMBER_MATCH_RX, (whole, before = '', token: string, rest: string, index = 0) => {
		if (!isWordChar(before) && !rest.match(/^\s/)) found = { match: token, index: index + before.length };
		return whole;
	});
	const match = found as TabCompleteMatch | null;
	return match && match.match.split(' ').length - 1 > 8 ? null : match;
}

/** slack's channel completer getMatch */
export function getChannelMatch(text: string): TabCompleteMatch | null {
	const found = text.match(CHANNEL_MATCH_RX);
	if (!found) return null;
	const [, before, token] = found;
	if (!token || isWordChar(before)) return null;
	const index = (found.index ?? 0) + before.length;
	return { match: text.slice(index), index };
}

/** slack's emoji completer getMatch */
export function getEmojiMatch(text: string, isUserSolicited: boolean): TabCompleteMatch | null {
	let match = '';
	let index = 0;
	text.replace(EMOJI_MATCH_RX, (whole, before: string, token: string, at: number) => {
		if (before === '+' || before === '-' || !isWordChar(before)) {
			index = at + before.length;
			match = text.substr(index, token.length);
		}
		return whole;
	});
	if (!match || EMOTICON_ONLY.test(match)) return null;
	if (!isUserSolicited && match.length < (index === 1 && (text[0] === '+' || text[0] === '-') ? 2 : 3)) return null;
	return { match, index };
}

type Listener = (state: AutocompleteState) => void;

/** selection counts by id, in memory */
const frecency = new Map<string, number>();

export interface AutocompleteController {
	tabCompleteOptions: TabCompleteOptions;
	autoSlugOptions: Pick<
		AutoSlugOptions,
		| 'isAutocompleteOpen'
		| 'promiseToSearchMembers'
		| 'promiseToSearchChannels'
		| 'promiseToSearchEmoji'
		| 'getUserHighlightWords'
		| 'broadcastKeywords'
	>;
	subscribe(listener: Listener): () => void;
	getState(): AutocompleteState;
	/** row hover */
	setSelectedIndex(index: number): void;
	/** row click */
	select(index: number): void;
	close(): void;
}

/** builds the tabcomplete options and menu state from a directory, as slack's TextyAutocomplete does */
export function createAutocomplete(
	directory: SlackDirectory,
	options: AutocompleteOptions = {}
): AutocompleteController {
	const limit = options.limit ?? 25;
	let state: AutocompleteState = {
		isOpen: false,
		type: null,
		results: [],
		selectedIndex: undefined,
		matchText: undefined,
		anchor: undefined
	};
	let matchIndex: number | undefined;
	let searchInFlight: string | null = null;
	let searchToken = 0;
	let api: Parameters<TabCompleteOptions['onInit']>[0] | undefined;
	const listeners = new Set<Listener>();
	const setState = (patch: Partial<AutocompleteState>) => {
		state = { ...state, ...patch };
		for (const listener of listeners) listener(state);
	};

	const bonus = (result: AutocompleteResult, query: string) => {
		let points = 0;
		const item = result.item;
		if (result.isExactMatch) points += 100;
		if (result.isEmojiExactMatch) points += 100;
		if (!result.isExactMatch && item.is_usergroup === undefined && !item.is_broadcast_keyword) {
			const names = [item.realName, item.name].filter(Boolean) as string[];
			points += Math.max(0, ...names.map((n) => similarity(query, n))) * 50;
		}
		if (item.is_usergroup || item.is_broadcast_keyword) points -= 25;
		const uses = frecency.get(item.id) ?? 0;
		return points + (uses ? 100 : 0) * (uses / Math.max(...frecency.values()));
	};

	/** slack's SearcherSorter: by match score then name, then frecency plus bonus points */
	const rank = (results: AutocompleteResult[], query: string) => {
		const sorted = results.sort((a, b) => a.score - b.score || a.item.name.localeCompare(b.item.name));
		const scored = sorted.map((result, index) => ({ result, index, total: bonus(result, query) }));
		scored.sort((a, b) => (a.total === b.total ? a.index - b.index : b.total - a.total));
		const seen = new Set<string>();
		return scored
			.map((s) => s.result)
			.filter(({ item }) => !seen.has(item.id) && seen.add(item.id))
			.slice(0, limit);
	};

	async function searchMembers(rawQuery: string): Promise<AutocompleteResult[]> {
		const query = rawQuery.replace(/^[@＠]/, '');
		const matcher = new FuzzyMatcher(query);
		const [users, groups] = await Promise.all([
			directory.searchUsers?.(query) ?? [],
			directory.searchUsergroups?.(query) ?? []
		]);
		const results: AutocompleteResult[] = [];
		for (const user of users) {
			const score = query
				? Math.min(
						matcher.score(normalizeForMatching(user.realName ?? '')),
						matcher.score(normalizeForMatching(user.name))
					)
				: 0;
			if (score <= 3)
				results.push({
					item: { id: user.id, name: user.name, realName: user.realName, avatarUrl: user.avatarUrl, isBot: user.isBot },
					score
				});
		}
		for (const group of groups) {
			const score = query
				? Math.min(
						matcher.normalizeAndScore(group.handle),
						group.name ? matcher.normalizeAndScore(group.name) : Infinity
					)
				: 0;
			if (score <= 3)
				results.push({
					item: { id: group.id, name: group.handle, handle: group.handle, realName: group.name, is_usergroup: true },
					score
				});
		}
		if (options.enableBroadcastKeywords) {
			for (const keyword of BROADCAST_KEYWORDS) {
				const score = query ? matcher.normalizeAndScore(keyword.name) : 0;
				if (score <= 3) results.push({ item: keyword, score });
			}
		}
		return rank(results, query);
	}

	async function searchChannels(rawQuery: string): Promise<AutocompleteResult[]> {
		const query = rawQuery.replace(/^[#＃]/, '');
		const matcher = new FuzzyMatcher(query);
		const channels = (await directory.searchChannels?.(query)) ?? [];
		const results: AutocompleteResult[] = [];
		for (const channel of channels) {
			if (channel.isIm || channel.isMpim) continue;
			const score = query ? matcher.score(normalizeForMatching(channel.name)) : 0;
			if (score <= 3)
				results.push({
					item: { id: channel.id, name: channel.name, isPrivate: channel.isPrivate },
					score,
					isExactMatch: channel.name === query
				});
		}
		return rank(results, query);
	}

	const matchIndices = (name: string, query: string) => {
		const at = name.indexOf(query);
		return at < 0 ? [] : Array.from({ length: query.length }, (_, i) => at + i);
	};

	async function searchEmoji(rawQuery: string): Promise<AutocompleteResult[]> {
		const query = rawQuery.replace(/:|：/g, '').toLowerCase();
		const custom = (await directory.searchCustomEmoji?.(query)) ?? [];
		const results: AutocompleteResult[] = [];
		for (const emoji of searchStandardEmoji(query, limit * 2)) {
			const name =
				emoji.names.find((n) => n === query) ??
				emoji.names.find((n) => n.startsWith(query)) ??
				emoji.names.find((n) => n.includes(query)) ??
				emoji.name;
			results.push({
				item: { id: emoji.name, name, hasSkinTones: !!emoji.skinVariations },
				score: name.startsWith(query) ? 0 : 1,
				isExactMatch: name === query,
				isEmojiExactMatch: name === query,
				emojiMatchIndices: matchIndices(name, query)
			});
		}
		for (const emoji of custom) {
			if (getStandardEmoji(emoji.name)) continue;
			results.push({
				item: { id: emoji.name, name: emoji.name, url: emoji.url },
				score: emoji.name.startsWith(query) ? 0 : 1,
				isExactMatch: emoji.name === query,
				isEmojiExactMatch: emoji.name === query,
				emojiMatchIndices: matchIndices(emoji.name, query)
			});
		}
		return rank(results, query);
	}

	const completers = [
		{ type: 'channel' as const, getMatch: (text: string) => getChannelMatch(text), search: searchChannels },
		{
			type: 'emoji' as const,
			getMatch: (text: string, solicited: boolean) => getEmojiMatch(text, solicited),
			search: searchEmoji
		},
		{ type: 'member' as const, getMatch: (text: string) => getMemberMatch(text), search: searchMembers }
	];

	const getInsertData = (result: AutocompleteResult | undefined): TabCompleteInsertData | null => {
		if (!result) return null;
		const { item } = result;
		if (state.type === 'emoji') {
			const tone =
				options.userSkinTone && options.userSkinTone > 1 && item.hasSkinTones
					? `:skin-tone-${options.userSkinTone}:`
					: '';
			return { text: '', slackemoji: { text: `:${item.name}:${tone}` } };
		}
		if (state.type === 'channel')
			return { text: `#${item.name}`, format: { slackmention: makeSlackmention(item.id, `#${item.name}`) } };
		const text = (item.is_usergroup ? `@${item.handle}` : `@${item.name}`).normalize();
		return { text, format: { slackmention: makeSlackmention(item.id, text, options.highlightIds) } };
	};

	const tabCompleteOptions: TabCompleteOptions = {
		getMatch(text, isUserSolicited, startIndex) {
			for (const completer of completers) {
				const match = completer.getMatch(text, isUserSolicited);
				if (!match) continue;
				matchIndex = startIndex + match.index;
				if (state.type !== completer.type)
					setState({ type: completer.type, results: [], selectedIndex: undefined, matchText: match.match });
				else setState({ matchText: match.match });
				return match;
			}
			return null;
		},
		search(query, done) {
			const completer = completers.find((c) => c.type === state.type);
			if (!completer) return;
			const token = ++searchToken;
			setState({ selectedIndex: undefined });
			completer.search(query).then(
				(results) => {
					if (token !== searchToken || query !== searchInFlight) return;
					setState({ results });
					done();
				},
				() => token === searchToken && api?.hideMenu()
			);
		},
		onSelect() {
			const result = state.selectedIndex === undefined ? undefined : state.results[state.selectedIndex];
			if (result) frecency.set(result.item.id, (frecency.get(result.item.id) ?? 0) + 1);
		},
		getInsertDataFromActiveResult: () =>
			getInsertData(state.selectedIndex === undefined ? undefined : state.results[state.selectedIndex]),
		shouldDisplayResults: (isUserSolicited) => !(state.results.length === 1 && isUserSolicited),
		canCompleteOnEmptyQuery: () => false,
		isOpen: () => state.isOpen,
		getMatchText: () => state.matchText,
		getMatchIndex: () => matchIndex,
		transformMatchIndex: (index) => (matchIndex = index),
		getMatchResults: () => state.results,
		setSearchInFlight: (query) => (searchInFlight = query),
		getSearchInFlight: () => searchInFlight,
		getSelectedIndex: () => state.selectedIndex,
		clearMatchState() {
			matchIndex = undefined;
			setState({ matchText: undefined, results: [] });
		},
		onRequestOpen: () => setState({ isOpen: true }),
		onRequestClose() {
			searchToken++;
			setState({ isOpen: false, selectedIndex: undefined, anchor: undefined });
		},
		onArrowKey(key) {
			const count = state.results.length;
			if (!state.isOpen || !count || (key !== 38 && key !== 40)) return undefined;
			searchInFlight = null;
			const current = state.selectedIndex;
			const next =
				key === 40
					? current === undefined
						? 0
						: current + 1 > count - 1
							? undefined
							: current + 1
					: current === undefined
						? count - 1
						: current - 1 < 0
							? undefined
							: current - 1;
			setState({ selectedIndex: next });
			api?.ariaActiveDescendant(next);
			return false;
		},
		clearSelectedIndex: () => setState({ selectedIndex: undefined }),
		possiblySelectFirstItem(callback) {
			if (state.selectedIndex === undefined) setState({ selectedIndex: 0 });
			callback();
		},
		positionMenu: (anchor) => setState({ anchor }),
		onInit: (init) => (api = init),
		abortSearch: () => searchToken++
	};

	const toAutoSlugResults = (results: AutocompleteResult[]): AutoSlugResult[] =>
		results.map((r) => ({ item: { ...r.item, name: r.item.name }, isEmojiExactMatch: r.isEmojiExactMatch }));

	return {
		tabCompleteOptions,
		autoSlugOptions: {
			isAutocompleteOpen: () => state.isOpen,
			getUserHighlightWords: () => options.highlightIds ?? [],
			promiseToSearchMembers: (q) => searchMembers(q).then(toAutoSlugResults),
			promiseToSearchChannels: (q) => searchChannels(q).then(toAutoSlugResults),
			promiseToSearchEmoji: (q) => searchEmoji(q).then(toAutoSlugResults),
			broadcastKeywords: options.enableBroadcastKeywords
				? BROADCAST_KEYWORDS.map(({ id, name }) => ({ id, name }))
				: undefined
		},
		subscribe(listener) {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		getState: () => state,
		setSelectedIndex(index) {
			if (state.isOpen && index !== state.selectedIndex) setState({ selectedIndex: index });
		},
		select(index) {
			setState({ selectedIndex: index });
			api?.performSelection();
		},
		close: () => api?.hideMenu({ reason: 'blur' })
	};
}
