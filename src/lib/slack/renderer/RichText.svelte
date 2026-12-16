<script lang="ts">
	import type { RichTextBlock } from '../shared/types';
	import Broadcast from './Broadcast.svelte';
	import ChannelMention from './ChannelMention.svelte';
	import Emoji from './Emoji.svelte';
	import Link from './Link.svelte';
	import MessageMention from './MessageMention.svelte';
	import { decodeEntities } from './mrkdwn';
	import { safeColor } from './safe';
	import {
		type BlockNode,
		type InlineNode,
		type ListNode,
		listStart,
		prepareRichText,
		splitTextBreaks
	} from './richText';
	import SlackDate from './SlackDate.svelte';
	import Styled from './Styled.svelte';
	import UserMention from './UserMention.svelte';
	import UsergroupMention from './UsergroupMention.svelte';

	/** one `rich_text` block, as slack's `.p-rich_text_block` */
	let { block, jumbomoji = true }: { block: RichTextBlock; jumbomoji?: boolean } = $props();

	const elements = $derived(prepareRichText($state.snapshot(block.elements), { jumbomoji }));
	const headingTags = ['h1', 'h2', 'h3', 'h4'] as const;
</script>

{#snippet textRun(node: Extract<InlineNode, { type: 'text' }>, firstInSection: boolean, firstInBlock: boolean)}
	{@const text = firstInBlock ? node.text.trimStart() : node.text}
	{@const parts = node.rawLineBreaks ? [text] : splitTextBreaks(text, firstInSection)}
	{#each parts as part, i (i)}
		{#if typeof part !== 'string'}
			{#if part.br === 'line'}<br aria-hidden="true" />{:else}<span
					aria-label=" "
					class="c-mrkdwn__br"
					data-stringify-type="paragraph-break"
				></span>{/if}
		{:else if part === '\t'}<span class="c-mrkdwn__tab">{'\t'}</span>{:else}<Styled style={node.style}>
				{part}
			</Styled>{/if}
	{/each}
{/snippet}

{#snippet inline(node: InlineNode | ListNode, index: number, firstSection: boolean)}
	{#if node.type === 'rich_text_list'}
		{@render blocks([node])}
	{:else}
		{@const style = node.style}
		{#if node.type === 'text'}
			{@render textRun(node, index === 0, firstSection && index === 0)}
		{:else if node.type === 'link'}
			{#if node.elements}
				<Link url={node.url}>
					{#each node.elements as child, i (i)}{@render inline(child, i + 1, false)}{/each}
				</Link>
			{:else if node.truncated && node.text}
				<Styled {style}><Link url={node.url} slug>{decodeEntities(node.text)}</Link></Styled>
			{:else}
				<Styled {style}><Link url={node.url}>{decodeEntities(node.text || node.url)}</Link></Styled>
			{/if}
		{:else if node.type === 'user'}
			<Styled {style}><UserMention id={node.user_id} /></Styled>
		{:else if node.type === 'usergroup'}
			<Styled {style}><UsergroupMention id={node.usergroup_id} /></Styled>
		{:else if node.type === 'channel'}
			<Styled {style}><ChannelMention id={node.channel_id} /></Styled>
		{:else if node.type === 'broadcast'}
			<Styled {style}><Broadcast range={node.range} /></Styled>
		{:else if node.type === 'emoji'}
			<Styled {style}>
				<Emoji name={node.name} unicode={node.unicode} skinTone={node.skin_tone} large={node.isJumbomoji} />
			</Styled>
		{:else if node.type === 'date'}
			<Styled {style}>
				<SlackDate ts={node.timestamp} format={node.format} link={node.url} fallback={node.fallback} />
			</Styled>
		{:else if node.type === 'color'}
			{@const color = safeColor(node.value)}
			<Styled {style}>
				{node.value}
				{#if color}<div class="c-mrkdwn__hex" style:background={color}></div>{/if}
			</Styled>
		{:else if node.type === 'message_mention'}
			<MessageMention element={node} />
		{/if}
	{/if}
{/snippet}

{#snippet inlineList(list: (InlineNode | ListNode)[] | undefined, firstSection: boolean)}
	{#each list ?? [] as node, i (i)}{@render inline(node, i, firstSection)}{/each}
{/snippet}

{#snippet richTextList(list: ListNode)}
	{@const kind = list.style === 'ordered' ? 'ordered' : 'bullet'}
	{@const els = list.elements}
	{@const start = listStart(list)}
	{@const cls = `p-rich_text_list p-rich_text_list__${kind} p-rich_text_list--nested`}
	{#snippet items()}
		{#each els as item, i (i)}
			<li data-stringify-indent={list.indent} data-stringify-border={list.border}>
				{@render inlineList(item.elements, false)}
			</li>
		{/each}
	{/snippet}
	{#if kind === 'ordered'}
		<ol
			data-stringify-type="ordered-list"
			data-list-tree
			class={cls}
			data-indent={list.indent}
			data-border={list.border}
			data-border-radius-top-cap={list.noBorderTopCap ? 0 : undefined}
			data-border-radius-bottom-cap={list.noBorderBottomCap ? 0 : undefined}
			start={start.start}
			style={start.counterReset ? `counter-reset: ${start.counterReset}` : undefined}
		>
			{@render items()}
		</ol>
	{:else}
		<ul
			data-stringify-type="unordered-list"
			data-list-tree
			class={cls}
			data-indent={list.indent}
			data-border={list.border}
			data-border-radius-top-cap={list.noBorderTopCap ? 0 : undefined}
			data-border-radius-bottom-cap={list.noBorderBottomCap ? 0 : undefined}
		>
			{@render items()}
		</ul>
	{/if}
{/snippet}

{#snippet blocks(list: BlockNode[])}
	{#each list as e, i (i)}
		{@const border = 'border' in e && e.border && e.border > 0 ? '1' : undefined}
		{#if e.type === 'rich_text_section'}
			{#if e.elements?.length}
				<div class="p-rich_text_section">{@render inlineList(e.elements, i === 0)}</div>
			{/if}
		{:else if e.type === 'rich_text_list'}
			{@render richTextList(e)}
		{:else if e.type === 'rich_text_quote'}
			<blockquote class="c-mrkdwn__quote" data-stringify-type="quote" data-stringify-border={border}>
				{@render inlineList(e.elements, false)}
			</blockquote>
		{:else if e.type === 'rich_text_preformatted'}
			<pre
				class="c-mrkdwn__pre"
				data-stringify-type="pre"
				data-stringify-border={border}
				data-stringify-language={e.language}><div class="p-rich_text_block--no-overflow">{@render inlineList(
						e.elements,
						false
					)}</div></pre>
		{:else if e.type === 'rich_text_header'}
			{@const level = Math.min(Math.max(e.level || 2, 1), 4)}
			<svelte:element
				this={headingTags[level - 1]}
				class="p-rich_text_header p-rich_text_header--level_{Math.min(level, 3)}"
				data-stringify-type="header"
			>
				{@render inlineList(e.elements, false)}
			</svelte:element>
		{:else if e.type === 'rich_text_divider'}
			<div role="separator" data-stringify-type="divider" class="p-rich_text_divider"></div>
		{:else if e.type === '_quote_group'}
			<blockquote class="c-mrkdwn__quote_group" data-stringify-type="quote">
				{@render blocks(e.elements)}
			</blockquote>
		{/if}
	{/each}
{/snippet}

<div class="p-rich_text_block" dir="auto">
	{@render blocks(elements)}
</div>
