<script module lang="ts">
	let Editor: typeof import('./ComposerEditor.svelte').default | null = $state(null);
	let loading: Promise<void> | null = null;

	/** loads the editor once, retrying after a failure */
	export function loadComposer(): Promise<void> {
		loading ??= import('./ComposerEditor.svelte').then(
			(module) => {
				Editor = module.default;
			},
			(error) => {
				loading = null;
				throw error;
			}
		);
		return loading;
	}
</script>

<script lang="ts">
	import { type Snippet, untrack } from 'svelte';
	import { trackUnsent } from '#lib/unsent.ts';
	import type { Block } from '../shared/types';
	import type ComposerEditor from './ComposerEditor.svelte';
	import FormattingToolbar from './FormattingToolbar.svelte';
	import Icon from './Icon.svelte';
	import IconButton from './IconButton.svelte';
	import type { SlackComposerPayload } from './types';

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

	/** message composer with formatting toolbar, autocomplete and emoji picker, plain text until the editor loads */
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

	let container = $state<HTMLDivElement | null>(null);
	let editor = $state<ComposerEditor | null>(null);
	let isFormattingEnabled = $state(true);
	let containerFocused = $state(false);
	let emojiPickerOpen = $state(false);

	// what's typed into the plain-text stand-in
	let draft = $state('');
	let standIn = $state<HTMLElement | null>(null);
	let composing = $state(false);
	let handedOff = $state(false);
	let typing = $state(false);
	let wanted = $state(false);
	let typingTimer: ReturnType<typeof setTimeout> | undefined;
	function noteTyping() {
		typing = true;
		clearTimeout(typingTimer);
		typingTimer = setTimeout(() => (typing = false), 1000);
	}
	function stopTyping() {
		clearTimeout(typingTimer);
		typing = false;
	}
	$effect(() => () => clearTimeout(typingTimer));

	const t = $derived(editor?.controller);
	const ready = $derived(Boolean(t?.texty) && handedOff);
	const load = () => loadComposer().catch(() => {});

	const readDraft = (element: HTMLElement) => {
		standIn = element;
		// text typed before the page hydrated
		draft = element.innerText.trim() ? element.innerText : '';
		return () => (standIn = null);
	};

	function caretIn(element: HTMLElement) {
		const selection = getSelection();
		if (!selection?.focusNode || !element.contains(selection.focusNode)) return draft.length;
		const before = document.createRange();
		before.selectNodeContents(element);
		before.setEnd(selection.focusNode, selection.focusOffset);
		return Math.min(before.toString().length, draft.length);
	}

	// moves the draft and the caret into Quill at a pause in typing, so no keystroke lands mid-swap
	$effect(() => {
		const texty = t?.texty;
		if (!texty || handedOff || composing || (typing && !wanted)) return;
		untrack(() => {
			const focused = standIn !== null && standIn === document.activeElement;
			const caret = standIn ? caretIn(standIn) : 0;
			if (draft.trim()) texty.setText(draft.replace(/\n$/, ''));
			if (focused) {
				texty.focus();
				texty.quill.setSelection(caret, 0);
			}
			handedOff = true;
		});
	});

	// actions waiting for the editor to load
	const pending: ((editor: ComposerEditor) => void)[] = [];
	function whenReady(action: (editor: ComposerEditor) => void) {
		if (editor && ready) return action(editor);
		pending.push(action);
		wanted = true;
		load();
	}
	$effect(() => {
		const current = ready ? editor : null;
		if (!current) return;
		untrack(() => {
			for (const action of pending.splice(0)) action(current);
		});
	});

	$effect(() => trackUnsent(() => (ready ? !(t?.isEmpty ?? true) : Boolean(draft.trim()))));

	const escapeMrkdwn = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

	async function send() {
		if (ready) return editor?.send();
		const text = draft.trim();
		if (!text || disabled) return;
		const payload = { ops: [{ insert: `${text}\n` }], text: escapeMrkdwn(text), blocks: [] };
		if ((await onsubmit?.(payload)) !== false) clearDraft();
	}

	function clearDraft() {
		draft = '';
		if (standIn) standIn.textContent = '';
	}

	function standInKeydown(event: KeyboardEvent) {
		if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
		event.preventDefault();
		send();
	}

	export function focus() {
		if (ready) return t?.texty?.focus();
		standIn?.focus();
		load();
	}
	export function clear() {
		t?.texty?.clear();
		clearDraft();
	}
	export function getContents(): any[] {
		if (!ready) return draft.trim() ? [{ insert: `${draft}\n` }] : [];
		return t?.texty?.getContents().contents ?? [];
	}

	function onFormatButtonClick(format: string) {
		whenReady((editor) => editor.format(format));
	}

	function focusEditor(event: MouseEvent) {
		const target = event.target as HTMLElement;
		if (!target.closest('button')) focus();
	}

	/** keeps focus in the editor when a toolbar button is pressed */
	const keepEditorFocus = (event: MouseEvent) => event.preventDefault();

	const sendDisabled = $derived(disabled || (ready ? (t?.isEmpty ?? true) : !draft.trim()));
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
	onpointerenter={load}
	onfocusin={() => {
		containerFocused = true;
		load();
	}}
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
					textyHasFocus={t?.isFocused ?? false}
					activeFormats={t?.activeFormats ?? []}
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
			{#if !handedOff}
				<!-- Quill's markup, editable as plain text until Quill takes over -->
				<div
					class="texty_hide_tooltips c-texty_input--supports_opaque_blocks c-texty_input_unstyled ql-container"
					style={lineVars}
				>
					<div
						class="ql-editor"
						class:ql-blank={!draft.trim()}
						contenteditable={disabled ? 'false' : 'plaintext-only'}
						dir="auto"
						role="textbox"
						tabindex="0"
						aria-label={ariaLabel ?? placeholder}
						aria-multiline="true"
						{@attach readDraft}
						oninput={(event) => {
							draft = event.currentTarget.innerText;
							noteTyping();
						}}
						onblur={stopTyping}
						onkeydown={standInKeydown}
						oncompositionstart={() => (composing = true)}
						oncompositionend={() => (composing = false)}
					></div>
					<div class="ql-placeholder" aria-hidden="true">
						<span><div class="c-texty_input__placeholder">{placeholder}</div></span>
					</div>
				</div>
			{/if}
		</div>
		{#if Editor && container}
			<Editor
				bind:this={editor}
				bind:emojiPickerOpen
				{container}
				{placeholder}
				{ariaLabel}
				{disabled}
				{broadcastKeywords}
				{initialDelta}
				{initialBlocks}
				{onsubmit}
			/>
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
						onclick={() => {
							emojiPickerOpen = !emojiPickerOpen;
							load();
						}}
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
						onclick={() => whenReady((editor) => editor.controller.texty?.maybeTriggerMentionAutocomplete())}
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
</div>
