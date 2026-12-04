<script lang="ts">
	import { getDerivedFormatSvgIcon, getToolbarButtonLabel } from './formatting';
	import Icon from './Icon.svelte';

	let {
		anchor,
		items,
		activeFormats,
		onSelect,
		onClose
	}: {
		anchor: HTMLElement;
		items: string[];
		activeFormats: string[];
		onSelect: (format: string) => void;
		onClose: () => void;
	} = $props();

	let menu = $state<HTMLDivElement>();
	let position = $state<{ left: number; bottom: number } | null>(null);
	const checked = $derived(items.find((item) => activeFormats.includes(item)) ?? 'paragraph');

	// follows the anchor as the page scrolls or resizes
	$effect(() => {
		const place = () => {
			const rect = anchor.getBoundingClientRect();
			position = { left: rect.left - 12, bottom: window.innerHeight - rect.top + 4 };
		};
		place();
		window.addEventListener('scroll', place, { capture: true, passive: true });
		window.addEventListener('resize', place);
		return () => {
			window.removeEventListener('scroll', place, { capture: true });
			window.removeEventListener('resize', place);
		};
	});
	$effect(() => {
		if (position) menu?.querySelector<HTMLElement>('[role=menu]')?.focus({ preventScroll: true });
	});

	function onkeydown(event: KeyboardEvent) {
		const buttons = [...(menu?.querySelectorAll<HTMLElement>('[role=menuitemradio]') ?? [])];
		const current = buttons.indexOf(document.activeElement as HTMLElement);
		if (event.key === 'Escape') onClose();
		else if (event.key === 'ArrowDown') buttons[(current + 1) % buttons.length]?.focus({ preventScroll: true });
		else if (event.key === 'ArrowUp')
			buttons[(current - 1 + buttons.length) % buttons.length]?.focus({ preventScroll: true });
		else return;
		event.preventDefault();
	}
</script>

<!-- rendered in place, not portaled, so it keeps the composer's theme and font -->
<div class="ReactModalPortal">
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="ReactModal__Overlay ReactModal__Overlay--after-open c-popover c-popover--z_above_fs"
		onmousedown={(event) => event.target === event.currentTarget && onClose()}
	>
		<div
			class="ReactModal__Content ReactModal__Content--after-open popover c-popover__content"
			tabindex="-1"
			role="presentation"
			style="position: fixed; left: {position?.left ?? 0}px; bottom: {position?.bottom ?? 0}px; outline: none;{position
				? ''
				: ' visibility: hidden;'}"
		>
			<div role="presentation">
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div class="c-menu" data-qa="p-composer-menu" style="width: 248px" bind:this={menu} {onkeydown}>
					<div class="c-menu__items_scroller">
						<div class="c-menu__items" data-qa="menu_items" role="menu" aria-label="Formatting options" tabindex="-1">
							{#each items as item (item)}
								<div class="c-menu_item__li" data-qa="menu_item_button-wrapper">
									<button
										class="c-button-unstyled p-composer-menu-trigger-button p-composer__button__sticky p-composer__button--composer_ia p-composer__selection_button p-composer__button p-composer__button--sticky c-menu_item__button {item ===
										checked
											? 'c-menu_item__button--checked'
											: ''}"
										data-qa="menu_item_button"
										role="menuitemradio"
										aria-checked={item === checked}
										tabindex="-1"
										type="button"
										onmouseenter={(event) => event.currentTarget.classList.add('c-menu_item__button--highlighted')}
										onmouseleave={(event) => event.currentTarget.classList.remove('c-menu_item__button--highlighted')}
										onclick={() => onSelect(item)}
									>
										{#if item === checked}
											<div class="c-menu_item__checkmark"><Icon name="check" inline size={16} /></div>
										{/if}
										<div
											class="c-menu_item__icon c-menu_item__icon--border"
											data-qa="menu_item_icon"
											role="presentation"
										>
											<Icon name={getDerivedFormatSvgIcon(item)} inline />
										</div>
										<div class="c-menu_item__label">{getToolbarButtonLabel(item)}</div>
									</button>
								</div>
							{/each}
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>
</div>
