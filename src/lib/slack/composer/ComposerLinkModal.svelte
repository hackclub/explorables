<script lang="ts">
	import { isLinkUrlValid, normalizeLinkUrl, removeLink, saveLink } from '../texty/linkEdit';
	import type { Texty } from '../texty/texty';
	import Icon from './Icon.svelte';
	import IconButton from './IconButton.svelte';
	import type { LinkFormState } from './linkForm';

	let { texty, form, onClose }: { texty: Texty; form: LinkFormState; onClose: () => void } = $props();

	// svelte-ignore state_referenced_locally
	const { initialText, initialUrl, textIsEditable, range } = form;
	let text = $state(!textIsEditable || initialText !== initialUrl ? initialText : '');
	let url = $state(initialUrl ?? '');
	const link = $derived(normalizeLinkUrl(url));
	const canSave = $derived((text !== initialText || url !== (initialUrl ?? '')) && isLinkUrlValid(link));
	// svelte-ignore state_referenced_locally
	const quill = texty.quill;

	function close() {
		onClose();
		texty.focus();
	}

	const isBlank = (value: string) => !value || /^\s+$/.test(value);

	function submit() {
		if (!canSave) return;
		if (!link) {
			const textChanged = text !== (textIsEditable && initialText === initialUrl ? '' : initialText);
			removeLink(quill, range, !isBlank(text) && textChanged ? text : undefined);
			return close();
		}
		const displayText = isBlank(text) ? link : text;
		saveLink(quill, range, { didTextChange: displayText !== initialText, text: displayText, url: link });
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
						submit();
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
						class="platform-button platform-button--small platform-button--quiet c-dialog__cancel"
						data-qa="dialog_cancel"
						type="button"
						onclick={close}
					>
						Cancel
					</button>
					<button
						class="platform-button platform-button--small c-dialog__go"
						data-qa="dialog_go"
						disabled={!canSave}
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
