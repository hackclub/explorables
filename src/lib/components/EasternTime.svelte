<script lang="ts">
	let { at }: { at: string | Date } = $props();
	const date = $derived(new Date(at));
	// one fixed zone, so the server and the browser print the same text and nothing shifts
	const FORMAT = new Intl.DateTimeFormat('en-US', {
		timeZone: 'America/New_York',
		month: 'short',
		day: 'numeric',
		hour: 'numeric',
		minute: '2-digit'
	});
</script>

<time datetime={date.toISOString()} title="{date.toISOString().slice(0, 16).replace('T', ' ')} UTC">
	{FORMAT.format(date)} ET
</time>
