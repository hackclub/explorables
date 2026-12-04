<script lang="ts">
	import type { Snippet } from 'svelte';
	import Dashes from './Dashes.svelte';
	import PageTitle from './PageTitle.svelte';
	import PlatformHeader from './PlatformHeader.svelte';

	let {
		title,
		color,
		titleWidth,
		children,
		band
	}: { title: string; color: string; titleWidth?: string; children?: Snippet; band?: Snippet } = $props();
</script>

<div class="sky">
	<PlatformHeader />
	<div class="sky-body">
		<PageTitle text={title} {color} width={titleWidth} />
		{@render children?.()}
	</div>
	{#if band}<Dashes {color} />{/if}
</div>
{#if !band}<div class="under-sky"><Dashes color="var(--light-blue)" /></div>{/if}
{#if band}
	<div class="band" style:--band={color}>
		<div class="page-width">{@render band()}</div>
	</div>
	<Dashes {color} />
{/if}
