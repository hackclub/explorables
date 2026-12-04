<script lang="ts">
	import ComposerMenu from './ComposerMenu.svelte';
	import { getButtonsAndFormats, getDerivedFormatSvgIcon, getToolbarButtonLabel } from './formatting';
	import Icon from './Icon.svelte';
	import IconButton from './IconButton.svelte';

	let {
		textyHasFocus,
		activeFormats,
		isDisabled,
		onFormatButtonClick
	}: {
		textyHasFocus: boolean;
		activeFormats: string[];
		isDisabled: boolean;
		onFormatButtonClick: (format: string) => void;
	} = $props();

	const { buttons, menuItems } = getButtonsAndFormats();
	const firstFormat = buttons[0][0];
	let menuAnchor = $state<HTMLElement | null>(null);

	const has = (format: string) => activeFormats.includes(format);
	const shouldDisableButton = (format: string) =>
		isDisabled ||
		(has('code-block') && !['ordered-list', 'bullet-list', 'blockquote', 'code-block'].includes(format)) ||
		(format === 'bold' && (has('h1') || has('h2') || has('h3')));
	const shouldAdjoinToFormat = (format?: string) =>
		(has('border') && (has('bullet-list') || has('ordered-list'))) ||
		(!!format && has(format) && !shouldDisableButton(format));

	function buttonClass(group: string[], index: number) {
		const classes = [
			'p-composer__button--composer_ia p-composer__selection_button p-composer__button p-composer__button--sticky'
		];
		if (!textyHasFocus) classes.push('p-composer__button--no_pointer_events');
		if (shouldAdjoinToFormat(group[index - 1])) classes.push('p-composer__button--adjoin-left');
		if (shouldAdjoinToFormat(group[index + 1])) classes.push('p-composer__button--adjoin-right');
		if (shouldDisableButton(group[index])) classes.push('p-composer__button--disabled');
		return classes.join(' ');
	}

	/** keeps focus in the editor when a toolbar button is pressed (TextyFormattingBar onMouseDown) */
	const keepEditorFocus = (event: MouseEvent) => event.preventDefault();
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="p-texty_sticky_formatting_bar" onmousedown={keepEditorFocus}>
	<div class="p-composer__body p-composer__body--visible p-composer__body--unstyled">
		{#each buttons as group, groupIndex (groupIndex)}
			{#each group as format, index (format)}
				{#if format === 'menu'}
					{@const value = menuItems.find((item) => has(item)) ?? 'paragraph'}
					<IconButton
						size="medium"
						class="p-composer__menu-trigger {buttonClass(group, index)} p-composer__menu-trigger--portable_content"
						data-qa="{value}-composer-button"
						aria-label={getToolbarButtonLabel(value)}
						data-format={value}
						aria-haspopup="menu"
						tabindex={-1}
						onclick={(event) => (menuAnchor = event.currentTarget)}
					>
						<Icon name={getDerivedFormatSvgIcon(value)} />
						<div class="c-menu_item__icon"><Icon name="caret-down" /></div>
					</IconButton>
				{:else}
					{@const disabled = shouldDisableButton(format)}
					{@const pressed = has(format) || (format === 'blockquote' && has('border'))}
					<IconButton
						size="smedium"
						class={buttonClass(group, index)}
						data-qa="{format}-composer-button"
						role="button"
						tabindex={format === firstFormat && textyHasFocus ? 0 : -1}
						aria-label={getToolbarButtonLabel(format)}
						data-format={format}
						aria-disabled={disabled}
						aria-pressed={pressed && !disabled}
						onclick={() => onFormatButtonClick(format)}
					>
						<Icon name={getDerivedFormatSvgIcon(format)} />
					</IconButton>
				{/if}
				{#if index !== 0 && index === group.length - 1 && groupIndex !== buttons.length - 1}
					<span class="p-composer__separator"></span>
				{/if}
			{/each}
		{/each}
	</div>
	{#if menuAnchor}
		<ComposerMenu
			anchor={menuAnchor}
			items={menuItems}
			{activeFormats}
			onClose={() => (menuAnchor = null)}
			onSelect={(format) => {
				menuAnchor = null;
				onFormatButtonClick(format);
			}}
		/>
	{/if}
</div>
