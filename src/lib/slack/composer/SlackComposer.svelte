<script lang="ts">
	import type { Snippet } from 'svelte';
	import { getRawDirectory } from '../shared/directory.svelte';
	import type { Block } from '../shared/types';
	import type { SlackComposerPayload } from './types';
	import { convertBlocksToDelta, getMessagePayload } from '../texty/convert';
	import ComposerLinkModal from './ComposerLinkModal.svelte';
	import EmojiPicker from './EmojiPicker.svelte';
	import FormattingToolbar from './FormattingToolbar.svelte';
	import { applyFormattingToSelection } from './formatting';
	import Icon from './Icon.svelte';
	import IconButton from './IconButton.svelte';
	import { getLinkFormState, type LinkFormState } from './linkForm';
	import TextyAutocomplete from './TextyAutocomplete.svelte';
	import { useTexty } from './useTexty.svelte';

	interface Props {
		placeholder?: string;
		/** resolving to false keeps the text, for a send that failed */
		onsubmit?: (payload: SlackComposerPayload) => void | boolean | Promise<void | boolean>;
		/** Delta ops to start from, for editing */
		initialDelta?: any[];
		/** a message's blocks to start from, for editing */
		initialBlocks?: Block[];
		/** offer @here, @channel and @everyone in autocomplete (default true) */
		broadcastKeywords?: boolean;
		disabled?: boolean;
		class?: string;
		/** "dark" or "light", matching Slack's c-wysiwyg_container--theme_* */
		theme?: 'dark' | 'light';
		ariaLabel?: string;
		/** renders Slack's + button in the footer prefix */
		onAttachClick?: () => void;
		footerStart?: Snippet;
		footerEnd?: Snippet;
		/** replaces the send button */
		sendButton?: Snippet<[{ send: () => void; disabled: boolean }]>;
		maxLines?: number;
		minLines?: number;
	}

	/** message composer with formatting toolbar, autocomplete and emoji picker */
	let {
		placeholder,
		onsubmit,
		initialDelta,
		initialBlocks,
		broadcastKeywords = true,
		disabled = false,
		class: className = '',
		theme = 'light',
		ariaLabel,
		onAttachClick,
		footerStart,
		footerEnd,
		sendButton,
		maxLines,
		minLines = 1
	}: Props = $props();

	const directory = getRawDirectory();

	let container = $state<HTMLDivElement | null>(null);
	let isFormattingEnabled = $state(true);
	let containerFocused = $state(false);
	let linkForm = $state.raw<LinkFormState | null>(null);
	let emojiPickerOpen = $state(false);

	const t = useTexty({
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
		get initialContents() {
			// snapshots, because the conversions clone their input and can't clone state proxies
			if (initialDelta) return $state.snapshot(initialDelta);
			if (!initialBlocks) return undefined;
			return convertBlocksToDelta($state.snapshot(initialBlocks) as any, { directory, supportNonRichTextBlocks: true })
				.ops;
		},
		onEnter: () => send()
	});

	async function send() {
		const texty = t.texty;
		if (!texty || disabled || texty.isEmpty()) return;
		const ops = texty.getContents().contents;
		if ((await onsubmit?.({ ops, ...getMessagePayload({ ops }) })) !== false) texty.clear();
	}

	export function focus() {
		t.texty?.focus();
	}
	export function clear() {
		t.texty?.clear();
	}
	export function getContents(): any[] {
		return t.texty?.getContents().contents ?? [];
	}

	function onFormatButtonClick(format: string) {
		const texty = t.texty;
		if (!texty) return;
		if (format === 'link') {
			linkForm = getLinkFormState(texty);
			return;
		}
		const selection = texty.getSelection();
		if (selection) applyFormattingToSelection(texty.quill, format, selection);
		t.refreshFormats();
	}

	function focusEditor(event: MouseEvent) {
		const target = event.target as HTMLElement;
		if (!target.closest('button')) t.texty?.focus();
	}

	/** keeps focus in the editor when a toolbar button is pressed */
	const keepEditorFocus = (event: MouseEvent) => event.preventDefault();

	function pickEmoji(name: string) {
		emojiPickerOpen = false;
		const texty = t.texty;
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

	const sendDisabled = $derived(disabled || t.isEmpty);
	const lineVars = $derived(
		[minLines && `--min-lines: ${minLines}`, maxLines && `--max-lines: ${maxLines}`].filter(Boolean).join('; ')
	);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class="{className} c-wysiwyg_container c-wysiwyg_container--theme_{theme} c-wysiwyg_container--with_footer c-wysiwyg_container--theme_{theme}_bordered{containerFocused
		? ' c-wysiwyg_container--input_focused'
		: ''}{disabled ? ' c-wysiwyg_container--disabled' : ''} c-basic_container c-basic_container--size_medium{disabled
		? ' c-basic_container--disabled'
		: ''}"
	onfocusin={() => (containerFocused = true)}
	onfocusout={(event) => {
		const next = event.relatedTarget as Node | null;
		if (!next || !event.currentTarget.contains(next)) containerFocused = false;
	}}
>
	<div class="c-basic_container__body">
		{#if isFormattingEnabled}
			<div
				role="toolbar"
				tabindex="-1"
				aria-orientation="horizontal"
				aria-label="Formatting"
				class="c-wysiwyg_container__formatting"
				data-qa="wysiwyg-container_formatting-enabled"
				onclick={focusEditor}
				onkeydown={null}
			>
				<FormattingToolbar
					textyHasFocus={t.isFocused}
					activeFormats={t.activeFormats}
					isDisabled={disabled}
					{onFormatButtonClick}
				/>
			</div>
		{/if}
		<div
			class="c-texty_input_unstyled__container c-texty_input_unstyled__container--size_medium c-texty_input_unstyled__container--multi_line c-texty_input_unstyled__container--no_actions"
			data-buttons="1"
		>
			<div bind:this={container} data-qa="message_input" data-message-input="true" style={lineVars}></div>
		</div>
		{#if t.autocomplete}<TextyAutocomplete controller={t.autocomplete} />{/if}
		{#if emojiPickerOpen}
			<EmojiPicker onClose={() => (emojiPickerOpen = false)} onPick={pickEmoji} />
		{/if}
		{#if t.placeholderEl}
			<span use:portal={t.placeholderEl}><div class="c-texty_input__placeholder">{placeholder}</div></span>
		{/if}
		<div
			role="toolbar"
			tabindex="-1"
			aria-orientation="horizontal"
			aria-label="Composer actions"
			class="c-wysiwyg_container__footer c-wysiwyg_container__footer--with_formatting"
			onclick={focusEditor}
			onkeydown={null}
		>
			{#if onAttachClick || footerStart}
				<div class="c-wysiwyg_container__prefix" data-qa="wysiwyg-container_prefix">
					{#if onAttachClick}
						<div
							class="p-shortcuts_menu_trigger_button_container--composer_ia p-shortcuts_menu_trigger_button_container_unstyled p-shortcuts_menu_trigger_button_container_unstyled--composer_ia"
						>
							<IconButton
								size="smedium"
								class="c-wysiwyg_container__button c-wysiwyg_container__button--shortcuts p-shortcuts_menu_trigger_button--composer_ia"
								aria-label="Attach"
								aria-haspopup="menu"
								tabindex={0}
								onclick={onAttachClick}
							>
								<Icon name="plus" />
							</IconButton>
						</div>
					{/if}
					{@render footerStart?.()}
				</div>
			{/if}
			<div class="c-wysiwyg_container__toolbar_buttons" data-qa="wysiwyg-container_toolbar-buttons">
				<div class="c-texty_buttons" role="presentation" onmousedown={keepEditorFocus}>
					<IconButton
						size="smedium"
						class="c-wysiwyg_container__button c-wysiwyg_container__button--composer{isFormattingEnabled
							? ' c-wysiwyg_container__button--composer_active'
							: ''}"
						data-qa="texty_composer_button"
						aria-disabled={disabled}
						tabindex={-1}
						aria-label="Show formatting"
						aria-pressed={isFormattingEnabled}
						onclick={() => (isFormattingEnabled = !isFormattingEnabled)}
					>
						<Icon name="formatting" size={18} />
					</IconButton>
					<IconButton
						size="smedium"
						class="c-wysiwyg_container__button c-wysiwyg_container__button--emoji skin-tone-"
						data-qa="emoji_toolbar_button"
						tabindex={-1}
						aria-label="Emoji"
						aria-disabled={disabled}
						onclick={() => (emojiPickerOpen = !emojiPickerOpen)}
					>
						<div class="is-first"><Icon name="emoji" size={18} /></div>
						<div class="is-second"><Icon name="emoji-filled" size={18} /></div>
					</IconButton>
					<IconButton
						size="smedium"
						class="c-wysiwyg_container__button"
						data-qa="texty_mention_button"
						tabindex={-1}
						aria-label="Mention someone"
						onclick={() => t.texty?.maybeTriggerMentionAutocomplete()}
					>
						<Icon name="mentions" size={18} />
					</IconButton>
					{#if footerEnd}
						<span class="c-wysiwyg_container__footer_divider" data-qa="texty_buttons_divider"></span>
						{@render footerEnd()}
					{/if}
				</div>
			</div>
			<div class="c-wysiwyg_container__suffix" data-qa="wysiwyg-container_suffix">
				{#if sendButton}
					{@render sendButton({ send, disabled: sendDisabled })}
				{:else}
					<IconButton
						size="small"
						tabindex={sendDisabled ? -1 : 0}
						class="c-wysiwyg_container__button c-wysiwyg_container__button--send c-wysiwyg_container__button--experiment_draft_scheduling{sendDisabled
							? ' c-wysiwyg_container__button--disabled'
							: ''}"
						disabled={sendDisabled}
						aria-disabled={sendDisabled}
						data-qa="texty_send_button"
						aria-label="Send message"
						onclick={send}
					>
						<Icon name="send-filled" />
					</IconButton>
				{/if}
			</div>
		</div>
	</div>
	{#if linkForm && t.texty}
		<ComposerLinkModal texty={t.texty} form={linkForm} onClose={() => (linkForm = null)} />
	{/if}
</div>
