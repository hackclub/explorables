<script lang="ts">
	import { getRawDirectory } from '../shared/directory.svelte';
	import type { Block } from '../shared/types';
	import { applyFormattingToSelection } from '../texty/applyFormatting';
	import { convertBlocksToDelta, getMessagePayload } from '../texty/convert';
	import ComposerLinkModal from './ComposerLinkModal.svelte';
	import EmojiPicker from './EmojiPicker.svelte';
	import { getLinkFormState, type LinkFormState } from './linkForm';
	import TextyAutocomplete from './TextyAutocomplete.svelte';
	import type { SlackComposerPayload } from './types';
	import { useTexty } from './useTexty.svelte';

	interface Props {
		/** the element Quill mounts into */
		container: HTMLElement;
		placeholder?: string;
		ariaLabel?: string;
		disabled: boolean;
		broadcastKeywords: boolean;
		enterAddsLine?: boolean;
		initialBlocks?: Block[];
		onsubmit?: (payload: SlackComposerPayload) => void | boolean | Promise<void | boolean>;
		emojiPickerOpen: boolean;
	}

	/** SlackComposer's lazily loaded half: Quill, autocomplete and the emoji picker */
	let {
		container,
		placeholder,
		ariaLabel,
		disabled,
		broadcastKeywords,
		enterAddsLine = false,
		initialBlocks,
		onsubmit,
		emojiPickerOpen = $bindable()
	}: Props = $props();

	const directory = getRawDirectory();
	let linkForm = $state.raw<LinkFormState | null>(null);

	export const controller = useTexty({
		get container() {
			return container;
		},
		get ariaLabel() {
			return ariaLabel ?? placeholder;
		},
		get disabled() {
			return disabled;
		},
		get directory() {
			return directory;
		},
		get broadcastKeywords() {
			return broadcastKeywords;
		},
		get enterAddsLine() {
			return enterAddsLine;
		},
		get initialContents() {
			if (!initialBlocks) return undefined;
			// a snapshot, because the conversion clones its input and can't clone state proxies
			return convertBlocksToDelta($state.snapshot(initialBlocks) as any, { directory, supportNonRichTextBlocks: true })
				.ops;
		},
		onEnter: () => send(),
		onLinkShortcut: () => format('link')
	});

	/** what's typed, as send would hand it over, without clearing */
	export function current(): SlackComposerPayload | null {
		const texty = controller.texty;
		if (!texty) return null;
		const ops = texty.getContents().contents;
		return { ops, ...getMessagePayload({ ops }) };
	}

	export async function send() {
		const texty = controller.texty;
		if (!texty || disabled || texty.isEmpty()) return;
		const ops = texty.getContents().contents;
		if ((await onsubmit?.({ ops, ...getMessagePayload({ ops }) })) !== false) texty.clear();
	}

	export function format(format: string) {
		const texty = controller.texty;
		if (!texty) return;
		if (format === 'link') {
			linkForm = getLinkFormState(texty);
			return;
		}
		const selection = texty.getSelection();
		if (selection) applyFormattingToSelection(texty.quill, format, selection);
		controller.refreshFormats();
	}

	function pickEmoji(name: string) {
		emojiPickerOpen = false;
		const texty = controller.texty;
		if (!texty) return;
		const quill = texty.quill;
		const range = texty.lastSelection ?? { index: quill.getLength() - 1, length: 0 };
		quill.deleteText(range.index, range.length, 'user');
		quill.insertEmbed(range.index, 'slackemoji', { text: `:${name}:` }, 'user');
		quill.setSelection(range.index + 1, 0, 'user');
	}

	/** renders the node inside `target` */
	function portal(node: HTMLElement, target: HTMLElement) {
		target.appendChild(node);
		return { destroy: () => node.remove() };
	}
</script>

{#if controller.autocomplete}<TextyAutocomplete controller={controller.autocomplete} />{/if}
{#if emojiPickerOpen}
	<EmojiPicker onClose={() => (emojiPickerOpen = false)} onPick={pickEmoji} />
{/if}
{#if controller.placeholderEl}
	<span use:portal={controller.placeholderEl}><div class="c-texty_input__placeholder">{placeholder}</div></span>
{/if}
{#if linkForm && controller.texty}
	<ComposerLinkModal texty={controller.texty} form={linkForm} onClose={() => (linkForm = null)} />
{/if}
