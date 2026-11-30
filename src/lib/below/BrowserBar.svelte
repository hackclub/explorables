<script lang="ts">
	// The top of a browser window, for the page's example explorables: so each reads as a website someone made, apart
	// from the page around it. Three dots and the address. Decorative. The window itself is the box it's in, with the
	// browser class (below.css).
	let { url }: { url: string } = $props();
</script>

<div class="browser-bar" aria-hidden="true">
	<span class="browser-dots"><i></i><i></i><i></i></span>
	<span class="browser-url">{url}</span>
</div>
