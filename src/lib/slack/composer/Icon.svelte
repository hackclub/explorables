<script lang="ts">
	import { iconPaths } from './icons';

	/** 20x20 viewBox icon sized by --s or the parent font size */
	let { name, size, inline = false }: { name: string; size?: string | number; inline?: boolean } = $props();
</script>

<svg
	xmlns="http://www.w3.org/2000/svg"
	viewBox="0 0 20 20"
	data-5jx="true"
	data-qa={name}
	aria-hidden="true"
	class={inline ? 'is-inline' : ''}
	style={size ? `--s: ${size}px` : undefined}
>
	{@html iconPaths[name] ?? ''}
</svg>
