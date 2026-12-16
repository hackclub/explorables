<script lang="ts">
	import searchIcon from '#lib/assets/images/below/icon-search.svg?raw';
	import { inlineSvg } from '#lib/inline-svg.ts';

	let {
		action,
		placeholder,
		value = $bindable(''),
		label
	}: { action: string; placeholder: string; value?: string; label: string } = $props();
</script>

<form class="platform-search" method="get" {action} role="search">
	<label class="visually-hidden" for="search-q">{label}</label>
	{@html inlineSvg(searchIcon, 'platform-search-icon')}
	<input id="search-q" type="search" name="q" bind:value {placeholder} autocomplete="off" />
</form>
