<script lang="ts">
	import Quill from '../vendor/quill.js';
	import Icon from './Icon.svelte';
	import IconButton from './IconButton.svelte';
	import { type LinkFormState, normalizeUrl } from './linkForm';
	import type { TextyInstance } from './useTexty.svelte';

	const Delta = Quill.import('delta');

	let { texty, form, onClose }: { texty: TextyInstance; form: LinkFormState; onClose: () => void } = $props();

	// svelte-ignore state_referenced_locally
	const { initialText, initialUrl, textIsEditable, range } = form;
	let text = $state(!textIsEditable || initialText !== initialUrl ? initialText : '');
	let url = $state(initialUrl ?? '');
	const isDirty = $derived(text !== initialText || url !== (initialUrl ?? ''));
	// svelte-ignore state_referenced_locally
	const quill = texty.quill;

	function close() {
		onClose();
		texty.focus();
	}

	function submit() {
		const link = normalizeUrl(url);
		if (!link) {
			if (text && !/^\s+$/.test(text) && text !== (textIsEditable && initialText === initialUrl ? '' : initialText)) {
				const delta = new Delta().retain(range.index).delete(range.length).insert(text, { unlink: true });
				quill.updateContents(delta, 'user');
				quill.setSelection(range.index + text.length, 0);
			} else {
				quill.formatText(range.index, range.length, { link: false, unlink: true }, 'user');
				quill.setSelection(range.index + range.length, 0);
			}
			return close();
		}
		const displayText = !text || /^\s+$/.test(text) ? link : text;
		const delta = new Delta().retain(range.index);
		let cursor = range.index + displayText.length;
		if (displayText !== initialText || range.length === 0) {
			const kept = { ...quill.getFormat(range) };
			delete kept.slackmention;
			delete kept.link;
			if (range.length) delta.delete(range.length);
			delta.insert(displayText, { ...kept, link, unlink: false });
		} else {
			delta.retain(range.length, { link, slackmention: false, unlink: false });
		}
		if (range.length === 0) {
			delta.insert(' ');
			cursor += 1;
		}
		quill.updateContents(delta, 'user');
		quill.setSelection(cursor, 0);
		close();
	}

	function focusOnMount(node: HTMLElement, enabled: boolean) {
		if (enabled) node.focus();
	}
</script>

<div class="ReactModalPortal">
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="ReactModal__Overlay ReactModal__Overlay--after-open c-dialog"
		onmousedown={(event) => event.target === event.currentTarget && close()}
	>
		<div
			class="ReactModal__Content ReactModal__Content--after-open c-dialog__content"
			tabindex="-1"
			role="dialog"
			aria-label={initialUrl ? 'Edit link' : 'Add link'}
			aria-modal="false"
			data-qa="dialog"
			onkeydown={(event) => event.key === 'Escape' && close()}
		>
			<div class="c-dialog__header" data-qa="dialog_header">
				<h1 class="c-dialog__title overflow_ellipsis">{initialUrl ? 'Edit link' : 'Add link'}</h1>
				<IconButton size="medium" class="c-dialog__close" data-qa="dialog_close" aria-label="Close" onclick={close}>
					<Icon name="close" />
				</IconButton>
			</div>
			<div class="c-dialog__body c-dialog__body--slack_scrollbar" data-qa="dialog_body">
				<form
					onsubmit={(event) => {
						event.preventDefault();
						if (isDirty) submit();
					}}
				>
					<label
						id="composer-link-modal-text-1"
						for="composer-link-modal-text"
						class="c-label c-label--block c-label--pointer"
					>
						<span class="c-label__text">Text</span>
						<span class="c-label__children">
							<div>
								<input
									spellcheck={false}
									autocomplete="off"
									class="c-input_text"
									id="composer-link-modal-text"
									name="composer-link-modal-text"
									type="text"
									bind:value={text}
									disabled={!textIsEditable}
									use:focusOnMount={!initialText}
								/>
							</div>
						</span>
					</label>
					<label
						id="composer-link-modal-url-1"
						for="composer-link-modal-url"
						class="c-label c-label--block c-label--pointer"
						data-qa="composer-link-modal-label"
					>
						<span class="c-label__text">Link</span>
						<span class="c-label__children">
							<div>
								<input
									data-qa="composer-link-modal-url"
									spellcheck={false}
									autocomplete="off"
									class="c-input_text"
									id="composer-link-modal-url"
									name="composer-link-modal-url"
									type="text"
									bind:value={url}
									use:focusOnMount={!!initialText}
								/>
							</div>
						</span>
					</label>
					<button type="submit" style="display: none">Submit</button>
				</form>
			</div>
			<div class="c-dialog__footer c-dialog__footer--has_buttons" data-qa="dialog_footer">
				<div class="c-dialog__footer_buttons" data-qa="dialog_footer_buttons">
					<button
						class="button button--small button--quiet c-dialog__cancel"
						data-qa="dialog_cancel"
						type="button"
						onclick={close}
					>
						Cancel
					</button>
					<button
						class="button button--small c-dialog__go"
						data-qa="dialog_go"
						disabled={!isDirty}
						type="button"
						onclick={submit}
					>
						Save
					</button>
				</div>
			</div>
		</div>
	</div>
</div>
