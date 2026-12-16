<script lang="ts">
	let { color = 'var(--blue)' }: { color?: string } = $props();
</script>

<div class="platform-dashes" style:--color={color} aria-hidden="true"></div>
