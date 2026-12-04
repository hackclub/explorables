<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	/** icon-only button */
	let {
		size,
		class: className = '',
		children,
		disabled,
		...rest
	}: { size: 'small' | 'smedium' | 'medium'; children: Snippet } & HTMLButtonAttributes = $props();
</script>

<button
	class="c-button-unstyled c-icon_button c-icon_button--size_{size} {className} {disabled
		? 'c-button--disabled'
		: ''} c-icon_button--default"
	data-sk="tooltip_parent"
	type="button"
	{disabled}
	{...rest}
>
	{@render children()}
</button>
