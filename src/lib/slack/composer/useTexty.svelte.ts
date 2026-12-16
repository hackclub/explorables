import { untrack } from 'svelte';
import type { SlackDirectory } from '../shared/directory';
import { getStandardEmoji } from '../shared/emoji';
import { type AutocompleteController, createAutocomplete } from '../texty/autocomplete';
import { initTextyQuill } from '../texty/initQuill';
import { getSlackAutoSlugModule } from '../texty/modules/autoSlug';
import { getPlainClipboardModule } from '../texty/modules/clipboard';
import { getSlackEmojiModule } from '../texty/modules/emoji';
import { getSlackHorizontalRuleModule } from '../texty/modules/horizontalRule';
import { getSlackKeyboardModule } from '../texty/modules/keyboard';
import { getSlackLinkModule } from '../texty/modules/link';
import { getSlackMarkdownModule } from '../texty/modules/markdown';
import { getSlackMentionModule } from '../texty/modules/mention';
import { getSlackSlugModule } from '../texty/modules/slug';
import { getTabCompleteModule } from '../texty/modules/tabComplete';
import { resolveSlugs } from '../texty/slugs';
import { Texty } from '../texty/texty';
import Quill from '../vendor/quill.js';
import { getActiveFormats, shouldInsertNewline } from './formatting';

function getTextyQuill() {
	return initTextyQuill(Quill, {
		keyboard: getSlackKeyboardModule(Quill),
		clipboard: getPlainClipboardModule(Quill),
		tabcomplete: getTabCompleteModule(Quill),
		slackmention: getSlackMentionModule(Quill),
		slackemoji: getSlackEmojiModule(Quill),
		slacklink: getSlackLinkModule(Quill),
		slackmarkdown: getSlackMarkdownModule(Quill),
		slackhorizontalrule: getSlackHorizontalRuleModule(Quill),
		autoslug: getSlackAutoSlugModule(Quill),
		slackslug: getSlackSlugModule(Quill)
	});
}

/** read each field lazily (as getters) so changes are seen without remounting the editor */
export interface UseTextyProps {
	/** the element Texty mounts into */
	container: HTMLElement | null;
	ariaLabel?: string;
	disabled?: boolean;
	initialContents?: any[];
	/** the directory as provided: changing it remounts the editor */
	directory: SlackDirectory;
	/** offer @here, @channel and @everyone in autocomplete */
	broadcastKeywords?: boolean;
	/** Enter adds a line and Cmd/Ctrl+Enter sends, instead of Slack's Enter to send */
	enterAddsLine?: boolean;
	onEnter: () => void;
	onLinkShortcut: () => void;
}

/** mounts Texty into `container` and tracks focus, active formats and emptiness (call during component setup) */
export function useTexty(props: UseTextyProps) {
	let texty = $state.raw<Texty | null>(null);
	let autocomplete = $state.raw<AutocompleteController | null>(null);
	let placeholderEl = $state.raw<HTMLElement | null>(null);
	let isFocused = $state(false);
	let isEmpty = $state(true);
	let activeFormats = $state.raw<string[]>([]);
	let refreshFormats = () => {};

	$effect(() => {
		const container = props.container;
		const directory = props.directory;
		const broadcastKeywords = props.broadcastKeywords ?? true;
		if (!container) return;
		return untrack(() => {
			const updateActiveFormats = () => {
				const selection = texty?.getSelection();
				const next = getActiveFormats(selection ? texty!.getFormat(selection) : {});
				if (activeFormats.join() !== next.join()) activeFormats = next;
			};
			refreshFormats = updateActiveFormats;
			const ac = createAutocomplete(directory, { enableBroadcastKeywords: broadcastKeywords });
			const instance = new Texty(
				container as HTMLDivElement,
				{
					className: 'c-texty_input_unstyled',
					ariaLabel: props.ariaLabel,
					tabIndex: 0,
					useWysiwyg: true,
					supportsPortableContent: true,
					nestedListDepth: 5,
					modules: {
						clipboard: {},
						keyboard: {
							shouldInsertNewline: props.enterAddsLine
								? ({ metaKey, ctrlKey }: { metaKey?: boolean; ctrlKey?: boolean }) => !metaKey && !ctrlKey
								: shouldInsertNewline
						},
						tabcomplete: ac.tabCompleteOptions as any,
						slackmention: true,
						slackhorizontalrule: true,
						slackslug: { resolveSlugs: (urls: string[]) => resolveSlugs(urls, directory) },
						textsanitization: {},
						cleanembedsincode: true,
						cleanemptyinput: true
					},
					...(ac.autoSlugOptions as any),
					getCustomEmojiUrl: (name: string) => directory.getCustomEmoji(name),
					replaceNativeEmoji: true,
					isEmojiName: (name: string) => !!getStandardEmoji(name) || !!directory.getCustomEmoji(name),
					inlineEmojiIsEnabled: () => true,
					convertEmoticonsIsEnabled: () => true,
					onEnter: () => {
						props.onEnter();
						return false;
					},
					showLinkForm: () => props.onLinkShortcut(),
					onFocus: () => (isFocused = true),
					onBlur: () => (isFocused = false),
					onTextChange: () => {
						isEmpty = texty?.isEmpty() ?? true;
						updateActiveFormats();
					},
					onSelectionChange: updateActiveFormats
				},
				getTextyQuill
			);
			texty = instance;
			autocomplete = ac;
			placeholderEl = instance.placeholder;
			const initialContents = props.initialContents;
			if (initialContents?.length) {
				instance.setContents({ contents: initialContents }, { source: 'silent' });
				instance.clearHistory();
				isEmpty = instance.isEmpty();
			}
			return () => {
				ac.close();
				instance.unload();
				texty = null;
				autocomplete = null;
				placeholderEl = null;
				container.innerHTML = '';
				container.className = '';
			};
		});
	});

	$effect(() => {
		if (props.disabled) texty?.disable();
		else texty?.enable();
	});

	return {
		get texty() {
			return texty;
		},
		get autocomplete() {
			return autocomplete;
		},
		get placeholderEl() {
			return placeholderEl;
		},
		get isFocused() {
			return isFocused;
		},
		get isEmpty() {
			return isEmpty;
		},
		get activeFormats() {
			return activeFormats;
		},
		/** re-reads the formats at the cursor, which toggling one with nothing selected doesn't report */
		refreshFormats: () => refreshFormats()
	};
}
