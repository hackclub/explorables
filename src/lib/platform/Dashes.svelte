<script lang="ts">
	let { color = 'var(--blue)' }: { color?: string } = $props();
</script>

<div class="dashes" style:--color={color} aria-hidden="true"></div>
