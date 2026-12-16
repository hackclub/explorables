<script lang="ts">
	let { direction = 'right' }: { direction?: 'right' | 'left' | 'up-right' } = $props();
	const PATHS = {
		right: 'M4 12h15M13 6l6 6-6 6',
		left: 'M20 12H5M11 6l-6 6 6 6',
		'up-right': 'M7 17L17 7M9 7h8v8'
	};
</script>

<svg
	class="arrow-icon"
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="3"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	focusable="false"
>
	<path d={PATHS[direction]} />
</svg>

<style>
	.arrow-icon {
		display: inline-block;
		width: 0.85em;
		height: 0.85em;
		vertical-align: -0.08em;
	}
</style>
