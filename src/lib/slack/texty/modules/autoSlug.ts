import { EMOJI_NAME_SOURCE } from './emoji';
import { getOpLength, isOpStringInsert, isOpTextItem, makeSlackmention, type Op } from './mention';
import { MENTION_TERMINATORS } from './tabComplete';

export interface PotentialMention {
	type: 'member' | 'channel' | 'emoji';
	text: string;
	matchLength: number;
	label: string;
	labelWithoutPrefix: string;
	localIndex: number;
	globalIndex: number;
}

/** a search result as the autoslug and menu share it */
export interface AutoSlugResult {
	item: {
		id: string;
		name?: string;
		handle?: string;
		realName?: string;
		is_usergroup?: boolean;
		is_broadcast_keyword?: boolean;
		deleted?: boolean;
	};
	isEmojiExactMatch?: boolean;
}

const extra = MENTION_TERMINATORS.concat(['@', '#', '`', '$', '%', '^', '&', '+', '=', '|', '"', '/']);
const terminatorsWithoutDot = extra
	.filter((c) => c !== '.')
	.map((c) => `\\${c}`)
	.join('|');
const terminatorsWithoutUnderscore = extra
	.filter((c) => c !== '_')
	.map((c) => `\\${c}`)
	.join('|');
const MEMBER_RX = new RegExp(
	`(?:^|\\s)(?:[\\{|\\[|\\(|<|>|\\*|_|\\/|"|\u201C|\u2018|'|:]?)([@\uFF20].*?)(?=\\s|'s|\u2018s|\u2019s|\u2026|${terminatorsWithoutDot}|$)`,
	'g'
);
const MEMBER_OR_CHANNEL_RX = new RegExp(
	`(?:^|\\s)(?:[\\{|\\[|\\(|<|>|\\*|_|\\/|"|\u201C|\u2018|'|:]?)([@\uFF20#\uFF03].*?)(?=\\s|'s|\u2018s|\u2019s|\u2026|${terminatorsWithoutUnderscore}|$)`,
	'g'
);
const TRAILING_RX = new RegExp(`[\\.|\\s|${terminatorsWithoutDot}]+$`);
const PUNCTUATION_ONLY = /^['._\-\u2018\u2019]+$/;

/** slack's getPotentialMentionMatches */
export function getPotentialMentionMatches(contents: any, { useChannelTagging = false } = {}): PotentialMention[] {
	const matches: PotentialMention[] = [];
	let offset = 0;
	for (const op of contents.ops as Op[]) {
		if (op.attributes?.['code-block'] || !isOpTextItem(op) || op.attributes?.code || op.attributes?.link) {
			offset += getOpLength(op);
			continue;
		}
		const text: string = op.insert;
		text.replace(
			useChannelTagging ? MEMBER_OR_CHANNEL_RX : MEMBER_RX,
			(whole: string, token: string, index: number) => {
				let localIndex = index;
				for (const prefix of useChannelTagging ? ['@', '\uFF20', '#', '\uFF03'] : ['@', '\uFF20']) {
					const at = whole.indexOf(prefix);
					if (at > 0) localIndex += at;
				}
				const label = token.replace(TRAILING_RX, '');
				const labelWithoutPrefix = label.replace(useChannelTagging ? /^[@\uFF20#\uFF03]/ : /^[@\uFF20]/, '');
				if (labelWithoutPrefix.length) {
					matches.push({
						type: useChannelTagging && ['#', '\uFF03'].includes(token.charAt(0)) ? 'channel' : 'member',
						text,
						matchLength: token.length,
						label,
						labelWithoutPrefix,
						localIndex,
						globalIndex: localIndex + offset
					});
				}
				return whole;
			}
		);
		text.replace(
			new RegExp(`(${EMOJI_NAME_SOURCE})`, 'g'),
			(whole: string, token: string, _tone: string, index: number) => {
				const localIndex = index + Math.max(0, whole.indexOf(':'));
				const labelWithoutPrefix = token.replace(/:/g, '');
				if (!labelWithoutPrefix.length) return whole;
				if (/^:[0-9]+:$/.test(whole) && /(^|\s)[0-9]+$/.test(text.substring(0, index))) return whole;
				matches.push({
					type: 'emoji',
					text,
					matchLength: token.length,
					label: token,
					labelWithoutPrefix,
					localIndex,
					globalIndex: localIndex + offset
				});
				return whole;
			}
		);
		offset += getOpLength(op);
	}
	return matches;
}

interface Replacement {
	id: string;
	label: string;
	globalIndex: number;
	length: number;
	formats: Record<string, any>;
	type: 'mention' | 'emoji';
}

const normalizeName = (name: string) =>
	name
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase();

function isNameMatchGoodEnoughForRealMention(candidate: string, label: string): boolean {
	const a = normalizeName(candidate.replace(/^[@\uFF20]/, '')).split(/[ ._]/);
	const b = normalizeName(label.replace(/^[@\uFF20]/, '')).split(/[ \-._]/);
	return a.some((part) => part.split(/[-]/)[0] === b[0]);
}

const isNameSubstrMatch = (name: string, text: string, index = 0) =>
	normalizeName(name) === normalizeName(text.substr(index, name.length));

/** display text for a member, usergroup or broadcast search result */
export function getDisplayTextForSearchResult(item: AutoSlugResult['item']): string {
	if (item.is_broadcast_keyword) return `@${item.name}`;
	if (item.is_usergroup) return `@${item.handle}`;
	return `@${item.name}`;
}

/** slack's createPotentialMentionObject, without the frecency tie-break */
function createPotentialMentionObject(
	potential: PotentialMention,
	results: AutoSlugResult[],
	formats: Record<string, any>
): Replacement {
	const unverified: Replacement = {
		id: 'UNVERIFIED',
		label: potential.label,
		globalIndex: potential.globalIndex,
		length: potential.label.length,
		formats,
		type: 'mention'
	};
	const items = results.map((r) => r.item);
	if (items.length === 1 && items[0].is_broadcast_keyword)
		return {
			id: items[0].id,
			label: getDisplayTextForSearchResult(items[0]),
			globalIndex: potential.globalIndex,
			length: potential.matchLength,
			formats,
			type: 'mention'
		};
	const names = [
		...new Set(
			items
				.flatMap((item) => [
					getDisplayTextForSearchResult(item),
					!item.is_usergroup && !item.is_broadcast_keyword && item.realName ? `@${item.realName}` : ''
				])
				.map(normalizeName)
				.filter(Boolean)
		)
	].sort((a, b) => b.length - a.length);
	for (const name of names) {
		if (potential.label.length > name.length) break;
		const substr = isNameSubstrMatch(name, potential.text, potential.localIndex);
		if (!(substr || items.length <= 1)) continue;
		const matching = items.filter(
			(item) =>
				normalizeName(getDisplayTextForSearchResult(item)) === name ||
				(item.realName && normalizeName(`@${item.realName}`) === name)
		);
		if (
			isNameMatchGoodEnoughForRealMention(name, potential.label) &&
			matching.length === 1 &&
			(substr || !matching[0].is_usergroup)
		) {
			return {
				id: matching[0].id,
				label: getDisplayTextForSearchResult(matching[0]),
				globalIndex: potential.globalIndex,
				length: items.length !== 1 || substr ? name.length : unverified.length,
				formats,
				type: 'mention'
			};
		}
		if (substr)
			return { ...unverified, label: potential.text.substr(potential.localIndex, name.length), length: name.length };
	}
	return unverified;
}

export function buildPotentialMentionsDelta(
	replacements: Replacement[],
	highlightIds: string[],
	skipEmoji: boolean,
	Delta: any
) {
	let end = 0;
	let hasReplacements = false;
	const changes = new Delta();
	for (const replacement of replacements) {
		const gap = replacement.globalIndex - end;
		if (gap > 0) changes.retain(gap);
		if (skipEmoji && replacement.type === 'emoji') {
			changes.retain(replacement.length);
			end = replacement.globalIndex + replacement.length;
			continue;
		}
		changes.delete(replacement.length);
		if (replacement.type === 'emoji')
			changes.insert({ slackemoji: { text: replacement.label } }, { ...replacement.formats });
		else
			changes.insert(replacement.label, {
				...replacement.formats,
				slackmention: makeSlackmention(replacement.id, replacement.label, highlightIds)
			});
		hasReplacements = true;
		end = replacement.globalIndex + replacement.length;
	}
	return { changes, hasReplacements };
}

export interface AutoSlugOptions {
	isAutocompleteOpen(): boolean;
	getUserHighlightWords?(): string[];
	promiseToSearchMembers(query: string): Promise<AutoSlugResult[]>;
	promiseToSearchChannels(query: string): Promise<AutoSlugResult[]>;
	promiseToSearchEmoji(query: string): Promise<AutoSlugResult[]>;
	onMentionReplace?(info: { replacements: Replacement[]; isLastReplacement: boolean }): void;
	inlineEmojiIsEnabled?(): boolean;
	useChannelTagging?: boolean;
	/** broadcast keywords to match exactly without a search, from `enableBroadcastKeywords` */
	broadcastKeywords?: { id: string; name: string }[];
}

/** Slack's `autoslug` module: turns typed `@name `, `#channel ` and `:emoji:` into embeds */
export function getSlackAutoSlugModule(QuillClass: any) {
	const Module = QuillClass.import('core/module');
	const Delta = QuillClass.import('delta');
	return class SlackAutoSlugModule extends Module {
		declare quill: any;
		declare options: AutoSlugOptions;
		asyncResultCount = 0;
		searchesInFlight: string[] = [];
		searchesWithoutResults: string[] = [];
		debounceTimer: ReturnType<typeof setTimeout> | undefined;

		afterTextChangeQueue() {
			clearTimeout(this.debounceTimer);
			this.debounceTimer = setTimeout(() => this.processPotentialMentions(), 100);
		}

		unload() {
			clearTimeout(this.debounceTimer);
		}

		formatsAt(potential: PotentialMention) {
			const formats = this.quill.getFormat(potential.globalIndex, potential.matchLength);
			delete formats.slackmention;
			return formats.code || formats['code-block'] || formats.link || formats.slackslug ? null : formats;
		}

		cursorInside(potential: PotentialMention) {
			const cursor = this.quill.getSelection()?.index ?? 0;
			return cursor > potential.globalIndex && cursor <= potential.globalIndex + potential.matchLength;
		}

		processPotentialMentions() {
			if (this.options.isAutocompleteOpen()) return;
			const contents = this.quill.getContents();
			if (contents.length() <= 1) return;
			const immediate: Replacement[] = [];
			const pending: PotentialMention[] = [];
			for (const potential of getPotentialMentionMatches(contents, {
				useChannelTagging: !!this.options.useChannelTagging
			})) {
				if (!potential.labelWithoutPrefix.length) continue;
				if (
					potential.type !== 'emoji' &&
					(this.cursorInside(potential) || potential.labelWithoutPrefix.search(PUNCTUATION_ONLY) !== -1)
				)
					continue;
				const keyword =
					potential.type === 'member' &&
					this.options.broadcastKeywords?.find((k) => k.name === potential.labelWithoutPrefix);
				if (keyword) {
					const formats = this.formatsAt(potential);
					if (!formats) continue;
					immediate.push(
						createPotentialMentionObject(potential, [{ item: { ...keyword, is_broadcast_keyword: true } }], formats)
					);
				} else pending.push(potential);
			}
			const fresh = pending.filter(
				(p) => !this.searchesInFlight.includes(p.label) && !this.searchesWithoutResults.includes(p.label)
			);
			const unique = fresh.filter((p, i) => fresh.findIndex((q) => q.label === p.label) === i);
			this.asyncResultCount = unique.length;
			this.replacePotentialMentions(immediate, this.asyncResultCount > 0 || immediate.length > 1);
			this.searchAndReplaceMentions(unique);
		}

		replacePotentialMentions(replacements: Replacement[], hasPendingReplacements: boolean) {
			if (!replacements.length) return;
			const skipEmoji = !(this.options.inlineEmojiIsEnabled?.() ?? true);
			const { changes, hasReplacements } = buildPotentialMentionsDelta(
				replacements,
				this.options.getUserHighlightWords?.() ?? [],
				skipEmoji,
				Delta
			);
			if (!hasReplacements) return;
			this.quill.updateContents(changes);
			this.options.onMentionReplace?.({
				replacements,
				isLastReplacement: this.asyncResultCount === 1 && !hasPendingReplacements
			});
		}

		clearSearchCache() {
			this.searchesInFlight = [];
			this.searchesWithoutResults = [];
		}

		searchAndReplaceMentions(potentials: PotentialMention[]) {
			for (const potential of potentials) {
				if (potential.type === 'channel' && !this.options.useChannelTagging) continue;
				this.searchesInFlight.push(potential.label);
				const search =
					potential.type === 'member'
						? this.options.promiseToSearchMembers(potential.label).then((r) => r.filter((x) => !x.item.deleted))
						: potential.type === 'emoji'
							? this.options.promiseToSearchEmoji(potential.label).then((r) => r.filter((x) => x.isEmojiExactMatch))
							: this.options
									.promiseToSearchChannels(potential.label)
									.then((r) => r.filter((x) => x.item.name === potential.labelWithoutPrefix));
				search.then(
					(results) => this.processSearchResults(potential, results),
					() => this.processSearchResults(potential, [])
				);
			}
		}

		processSearchResults(searched: PotentialMention, results: AutoSlugResult[]) {
			if (!results.length) {
				this.searchesWithoutResults.push(searched.label);
				this.searchesInFlight = this.searchesInFlight.filter((l) => l !== searched.label);
				return;
			}
			const contents = this.quill.getContents();
			if (contents.length() <= 1) return;
			const replacements: Replacement[] = [];
			for (const potential of getPotentialMentionMatches(contents, {
				useChannelTagging: !!this.options.useChannelTagging
			})) {
				if (potential.label !== searched.label || !searched.labelWithoutPrefix.length) continue;
				if (potential.type !== 'emoji' && this.cursorInside(potential)) continue;
				const formats = this.formatsAt(potential);
				if (!formats) continue;
				if (searched.type === 'channel') {
					const channel = results[0].item;
					replacements.push({
						id: channel.id,
						label: `#${channel.name}`,
						globalIndex: potential.globalIndex,
						length: potential.matchLength,
						formats,
						type: 'mention'
					});
				} else if (searched.type === 'emoji') {
					replacements.push({
						id: results[0].item.id,
						label: `:${results[0].item.name}:`,
						globalIndex: potential.globalIndex,
						length: potential.matchLength,
						formats,
						type: 'emoji'
					});
				} else replacements.push(createPotentialMentionObject(potential, results, formats));
			}
			const pending = !(this.searchesInFlight.length === 1 && this.searchesInFlight.includes(searched.label));
			this.replacePotentialMentions(replacements, pending);
			this.searchesInFlight = this.searchesInFlight.filter((l) => l !== searched.label);
			if (!pending) this.asyncResultCount = 0;
		}
	};
}

export { isOpStringInsert };
