<script lang="ts">
	import { fullTimestamp, tsToDate } from './dates';
	import { getRendererOptions } from './options.svelte';

	let { editedTs, omitWhitespace = false }: { editedTs: string; omitWhitespace?: boolean } = $props();

	const options = getRendererOptions();
	const pad = $derived(omitWhitespace ? '' : ' ');
</script>

<span
	class="c-message__edited_label"
	dir="ltr"
	title={fullTimestamp(tsToDate(editedTs), { time24: options.time24, seconds: false })}
>
	{pad}(edited){pad}
</span>
