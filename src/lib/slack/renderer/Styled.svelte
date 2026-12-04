<script lang="ts">
	import type { Snippet } from 'svelte';
	import Self from './Styled.svelte';
	import type { NodeStyle } from './richText';

	let { style, children }: { style?: NodeStyle; children: Snippet } = $props();
</script>

{#if style?.code}
	<code
		data-stringify-type="code"
		class="c-mrkdwn__code{style.noLeftCap ? ' c-mrkdwn__code--no_left_cap' : ''}{style.noRightCap
			? ' c-mrkdwn__code--no_right_cap'
			: ''}"
	>
		<Self style={{ ...style, code: false }}>{@render children()}</Self>
	</code>
{:else if style?.bold}
	<b data-stringify-type="bold"><Self style={{ ...style, bold: false }}>{@render children()}</Self></b>
{:else if style?.underline}
	<u data-stringify-type="underline"><Self style={{ ...style, underline: false }}>{@render children()}</Self></u>
{:else if style?.italic}
	<i data-stringify-type="italic"><Self style={{ ...style, italic: false }}>{@render children()}</Self></i>
{:else if style?.strike}
	<s data-stringify-type="strike"><Self style={{ ...style, strike: false }}>{@render children()}</Self></s>
{:else}
	{@render children()}
{/if}
