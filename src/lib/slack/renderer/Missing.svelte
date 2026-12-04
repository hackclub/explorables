<script lang="ts">
	let { width, channel = false }: { width: number; channel?: boolean } = $props();
</script>

<span
	class="{channel ? 'c-missing_channel c-missing_channel--unknown ' : ''}c-missing_text c-missing_text--unknown"
	style:width="{width}px"
></span>
