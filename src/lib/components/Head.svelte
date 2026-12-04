<script lang="ts">
	import { page } from '$app/state';
	import { Program } from '#lib/program.ts';

	let {
		title,
		description = Program.DESCRIPTION,
		indexed
	}: { title?: string; description?: string; indexed?: boolean } = $props();

	const fullTitle = $derived(title ? `${title} | ${Program.NAME}` : Program.NAME);
	const url = $derived(new URL(page.url.pathname, page.url.origin).href);
	// static/og-image.png, made by pnpm og-image
	const image = $derived(new URL('/og-image.png', page.url.origin).href);
</script>

<svelte:head>
	<title>{fullTitle}</title>
	<meta name="description" content={description} />
	{#if !indexed && (page.route.id !== '/[[panel=landing]]' || page.params.panel === 'about')}
		<meta name="robots" content="noindex" />
	{/if}

	<meta property="og:site_name" content={Program.NAME} />
	<meta property="og:type" content="website" />
	<meta property="og:title" content={fullTitle} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={url} />
	<meta property="og:image" content={image} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="For teens (13-18): make an explorable, get free prizes!" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={fullTitle} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={image} />
</svelte:head>
