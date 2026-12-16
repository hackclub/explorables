<script module lang="ts">
	// slack's split of the toolbar into what fits and what goes behind the overflow button
	function keepFromStart(groups: string[][], count: number): string[][] {
		if (count <= 0) return [['overflow']];
		const kept: string[][] = [];
		let n = 0;
		for (const group of groups) {
			const row: string[] = [];
			kept.push(row);
			for (const format of group) {
				row.push(format);
				if (++n === count) return [...kept, ['overflow']];
			}
		}
		return kept;
	}

	function keepFromEnd(groups: string[][], count: number): string[][] {
		if (count <= 0) return [];
		const kept: string[][] = [];
		let n = 0;
		for (let i = groups.length - 1; i >= 0; i--) {
			const row: string[] = [];
			kept.unshift(row);
			for (let j = groups[i].length - 1; j >= 0; j--) {
				row.unshift(groups[i][j]);
				if (++n === count) return kept;
			}
		}
		return kept;
	}
</script>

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
	const total = buttons.flat().length;
	let menuAnchor = $state<HTMLElement | null>(null);
	let width = $state(0);
	let overflowOpen = $state(false);
	let bar = $state<HTMLElement>();
	let overflowMenu = $state<HTMLElement>();
	let overflowRight = $state(0);

	// one 36px slot per button, as slack counts them
	const slots = $derived(Math.floor(width / 36));
	const visible = $derived(!width || slots >= total ? buttons : keepFromStart(buttons, slots - 1));
	const hidden = $derived(visible === buttons ? [] : keepFromEnd(buttons, total - (visible.flat().length - 1)));
	$effect(() => {
		if (!hidden.length) overflowOpen = false;
	});
	// right-aligned under the overflow button, kept inside the toolbar
	$effect(() => {
		if (!overflowOpen || !bar || !overflowMenu) return;
		const box = bar.getBoundingClientRect();
		const button = bar.querySelector('[data-format="overflow"]')?.getBoundingClientRect();
		if (!button) return;
		overflowRight =
			box.right - Math.max(Math.min(button.right, box.right - 4), box.left + 4 + overflowMenu.offsetWidth);
	});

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

	function click(format: string) {
		if (format === 'overflow') {
			overflowOpen = !overflowOpen;
			return;
		}
		overflowOpen = false;
		onFormatButtonClick(format);
	}
</script>

{#snippet groupsOf(groups: string[][], inOverflow: boolean)}
	{#each groups as group, groupIndex (groupIndex)}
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
				{@const pressed =
					has(format) || (format === 'blockquote' && has('border')) || (format === 'overflow' && overflowOpen)}
				<IconButton
					size="smedium"
					class={buttonClass(group, index)}
					data-qa="{format}-composer-button"
					role={inOverflow ? 'menuitemcheckbox' : 'button'}
					tabindex={format === firstFormat && textyHasFocus ? 0 : -1}
					aria-label={getToolbarButtonLabel(format)}
					data-format={format}
					aria-disabled={disabled}
					aria-pressed={inOverflow ? undefined : pressed && !disabled}
					aria-checked={inOverflow ? pressed && !disabled : undefined}
					onclick={() => click(format)}
				>
					<Icon name={getDerivedFormatSvgIcon(format)} />
				</IconButton>
			{/if}
			{#if index !== 0 && index === group.length - 1 && groupIndex !== groups.length - 1}
				<span class="p-composer__separator"></span>
			{/if}
		{/each}
	{/each}
{/snippet}

<div class="p-texty_sticky_formatting_bar" bind:this={bar} bind:clientWidth={width}>
	<div class="p-composer__body p-composer__body--visible p-composer__body--unstyled">
		{@render groupsOf(visible, false)}
		{#if overflowOpen && hidden.length}
			<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
			<div
				class="p-composer__body p-composer__body--visible p-composer__body--overflow"
				role="menu"
				tabindex="-1"
				style:right="{overflowRight}px"
				bind:this={overflowMenu}
				onkeydown={(event) => event.key === 'Escape' && (overflowOpen = false)}
			>
				{@render groupsOf(hidden, true)}
			</div>
		{/if}
	</div>
	{#if menuAnchor}
		<ComposerMenu
			anchor={menuAnchor}
			items={menuItems}
			{activeFormats}
			onClose={() => (menuAnchor = null)}
			onSelect={(format) => {
				menuAnchor = null;
				click(format);
			}}
		/>
	{/if}
</div>
