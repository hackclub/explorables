<script lang="ts">
	import type { Errors } from '#lib/signup-form.ts';

	let { errors }: { errors: Errors } = $props();

	const messages = $derived.by(() => {
		const seen = new Map<string, string>();
		for (const [field, message] of Object.entries(errors)) {
			if (message && !seen.has(message)) seen.set(message, field);
		}
		return [...seen];
	});
</script>

{#if messages.length}
	<div role="alert">
		<p>Fix {messages.length === 1 ? 'this' : 'these'}:</p>
		<ul>
			{#each messages as [message, field] (field)}
				<li><a href="#signup_{field}">{message}</a></li>
			{/each}
		</ul>
	</div>
{/if}
