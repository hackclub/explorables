<script lang="ts">
	let { url }: { url: string } = $props();
</script>

<div class="below-browser-bar" aria-hidden="true">
	<span class="below-browser-dots"><i></i><i></i><i></i></span>
	<span class="below-browser-url">{url}</span>
</div>
