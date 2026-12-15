<script lang="ts">
	import Broadcast from './Broadcast.svelte';
	import ChannelMention from './ChannelMention.svelte';
	import Emoji from './Emoji.svelte';
	import Link from './Link.svelte';
	import { decodeEntities, type MrkdwnNode, parseMrkdwn } from './mrkdwn';
	import { safeColor } from './safe';
	import SlackDate from './SlackDate.svelte';
	import UserMention from './UserMention.svelte';
	import UsergroupMention from './UsergroupMention.svelte';

	/** slack mrkdwn text (a message's `text` or a mrkdwn text object) */
	let {
		text,
		class: className,
		jumbomoji = true,
		wrap = true
	}: { text: string; class?: string; jumbomoji?: boolean; wrap?: boolean } = $props();

	const nodes = $derived(parseMrkdwn(text ?? '', { jumbomoji }));
</script>

{#snippet list(nodes: MrkdwnNode[])}
	{#each nodes as node, i (i)}{@render view(node)}{/each}
{/snippet}

{#snippet view(node: MrkdwnNode)}
	{#if node.type === undefined}
		{decodeEntities(node.text)}
	{:else if node.type === 'bold'}
		<b data-stringify-type="bold">{@render list(node.contents)}</b>
	{:else if node.type === 'italic'}
		<i data-stringify-type="italic">{@render list(node.contents)}</i>
	{:else if node.type === 'strike'}
		<svelte:element this={'strike'} data-stringify-type="strike">{@render list(node.contents)}</svelte:element>
	{:else if node.type === 'code'}
		<code class="c-mrkdwn__code" data-stringify-type="code">{@render list(node.contents)}</code>
	{:else if node.type === 'pre'}
		<pre class="c-mrkdwn__pre" data-stringify-type="pre">{@render list(node.contents)}</pre>
	{:else if node.type === 'quote'}
		<blockquote
			class="c-mrkdwn__quote"
			data-stringify-type={node.contents[0]?.type === 'long_quote_prefix' ? 'blockquote' : 'quote'}
		>
			{@render list(node.contents)}
		</blockquote>
	{:else if node.type === 'highlight'}
		<span class="c-mrkdwn__highlight">{@render list(node.contents)}</span>
	{:else if node.type === 'line_break'}
		<br />
	{:else if node.type === 'paragraph_break'}
		<span class="c-mrkdwn__br" data-stringify-type="paragraph-break"></span>
	{:else if node.type === 'space_hard'}
		{' '}<wbr />
	{:else if node.type === 'link'}
		<Link url={decodeEntities(node.url)}>{@render list(node.contents)}</Link>
	{:else if node.type === 'member'}
		<UserMention id={node.id} fallback={node.fallback} />
	{:else if node.type === 'channel'}
		<ChannelMention id={node.id} fallback={node.name} />
	{:else if node.type === 'emoji'}
		<Emoji name={node.name} />
	{:else if node.type === 'jumbomoji'}
		<Emoji name={node.name} large />
	{:else if node.type === 'hex'}
		{@const color = safeColor(node.color)}
		{#if color}<div class="c-mrkdwn__hex" style:background={color}></div>{/if}
	{:else if node.type === 'command'}
		{@const data = node.data}
		{#if data.type === 'here' || data.type === 'channel' || data.type === 'everyone' || data.type === 'group'}
			<Broadcast range={data.type} />
		{:else if data.type === 'subteam'}
			{#if data.id}<UsergroupMention id={data.id} fallback={data.label} />{/if}
		{:else if data.type === 'date'}
			{#if data.ts && data.format}
				<SlackDate ts={data.ts} format={data.format} link={data.link} fallback={data.label} />
			{:else if data.label}<span>{data.label}</span>{/if}
		{:else}
			<code class="sk_primary_foreground">{node.token}</code>
		{/if}
	{:else if node.type === 'unknown'}
		<code class="sk_primary_foreground">{node.token}</code>
	{/if}
{/snippet}

{#if text}
	{#if wrap}
		<span class={className} dir="auto">{@render list(nodes)}</span>
	{:else}
		{@render list(nodes)}
	{/if}
{/if}
