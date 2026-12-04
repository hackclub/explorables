<script lang="ts">
	import Emoji from './Emoji.svelte';
	import Mrkdwn from './Mrkdwn.svelte';

	let { text, class: className = '' }: { text: { type: string; text: string; emoji?: boolean }; class?: string } =
		$props();

	const parts = $derived(
		text.emoji === false ? [text.text] : text.text.split(/(:[a-z0-9_+'-]+:(?::skin-tone-[2-6]:)?)/)
	);
</script>

{#if text.type === 'mrkdwn'}
	<div class={`p-mrkdwn_element ${className}`.trim()}>
		<Mrkdwn text={text.text} jumbomoji={false} />
	</div>
{:else}
	<div class={`p-plain_text_element ${className}`.trim()}>
		<span dir="auto">
			{#each parts as part, i (i)}{#if i % 2}<Emoji name={part} />{:else}{part}{/if}{/each}
		</span>
	</div>
{/if}
