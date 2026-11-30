<script lang="ts">
	let { url }: { url: string } = $props();
</script>

<div class="browser-bar" aria-hidden="true">
	<span class="browser-dots"><i></i><i></i><i></i></span>
	<span class="browser-url">{url}</span>
</div>
