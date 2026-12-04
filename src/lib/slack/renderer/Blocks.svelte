<script lang="ts">
	import type { Block, SlackMessage } from '../shared/types';
	import RichText from './RichText.svelte';
	import TextObject from './TextObject.svelte';

	/** a message's blocks, as slack's `.p-block_kit_renderer`; unsupported block types draw nothing */
	let { blocks, editedTs }: { blocks: SlackMessage['blocks']; editedTs?: string } = $props();

	const SUPPORTED = new Set(['rich_text', 'header', 'divider', 'section', 'context']);
	const headingTags = ['h1', 'h2', 'h3', 'h4'] as const;

	const shown = $derived((blocks ?? []).filter((b): b is Block => SUPPORTED.has(b.type)));
	const lastRichText = $derived(shown.map((b) => b.type).lastIndexOf('rich_text'));
</script>

<div class="p-block_kit_renderer">
	{#each shown as block, i (i)}
		<div
			class="p-block_kit_renderer__block_wrapper{i === 0 ? ' p-block_kit_renderer__block_wrapper--first' : ''}"
			data-block-id={block.block_id}
			data-block-type={block.type}
		>
			{#if block.type === 'rich_text'}
				<RichText {block} editedTs={i === lastRichText ? editedTs : undefined} />
			{:else if block.type === 'header'}
				{@const level = block.level}
				<div class="p-header_block">
					<svelte:element
						this={level ? headingTags[Math.min(Math.max(level, 1), 4) - 1] : 'h2'}
						class="p-header_block__text{level
							? ` p-header_block--level_${Math.min(level, 3)}`
							: ''} p-header_block--flat_scale"
						data-stringify-type="header"
					>
						<TextObject text={block.text} />
					</svelte:element>
				</div>
			{:else if block.type === 'divider'}
				<div role="separator" data-stringify-type="divider" class="p-divider_block"></div>
			{:else if block.type === 'section'}
				<div class="p-section_block">
					<div class="p-section_block_text_content">
						{#if block.text}
							<div class="p-section_block__text"><TextObject text={block.text} /></div>
						{/if}
						{#if block.fields}
							<div class="p-section_block__fields">
								{#each block.fields as field, j (j)}
									<div class="p-field_section"><TextObject text={field} /></div>
								{/each}
							</div>
						{/if}
					</div>
				</div>
			{:else if block.type === 'context'}
				<div class="p-context_block">
					{#each block.elements as e, j (j)}
						<div class="p-context_block_element">
							{#if e.type === 'image'}
								<div
									class="p-section_block__image p-context_block_group__image"
									role="img"
									aria-label={e.alt_text}
									title={e.alt_text}
									style:background-image={`url("${e.image_url}")`}
								></div>
								<div class="p-context_block_spacing--image"></div>
							{:else}
								<TextObject text={e} class="p-context_block__text" />
								{#if e.type === 'mrkdwn'}<div class="p-context_block_spacing--mrkdwn"></div>{/if}
							{/if}
						</div>
					{/each}
				</div>
			{/if}
		</div>
	{/each}
</div>
