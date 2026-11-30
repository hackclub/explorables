<script lang="ts">
	import { page } from '$app/state';
	import { Program } from '#lib/program.ts';

	// The page's <title>, description and link previews (Slack, Discord, iMessage...). Every page renders one. Only the
	// landing page and the pages marked `indexed` (the Educator Guide) are for search engines; the rest (signup,
	// status, admin...) aren't public pages yet. The description defaults to the program's own.
	let {
		title,
		description = Program.DESCRIPTION,
		indexed = false
	}: { title?: string; description?: string; indexed?: boolean } = $props();

	const fullTitle = $derived(title ? `${title} | ${Program.NAME}` : Program.NAME);
	// Absolute, from the request's own host, which hooks.server.ts only allows for our domains.
	const url = $derived(new URL(page.url.pathname, page.url.origin).href);
	// The link preview's picture: static/og-image.png, shot from /og-image (pnpm og-image).
	const image = $derived(new URL('/og-image.png', page.url.origin).href);
</script>

<svelte:head>
	<title>{fullTitle}</title>
	<meta name="description" content={description} />
	{#if !indexed && page.route.id !== '/[[panel=stickers]]'}<meta name="robots" content="noindex" />{/if}

	<meta property="og:site_name" content={Program.NAME} />
	<meta property="og:type" content="website" />
	<meta property="og:title" content={fullTitle} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={url} />
	<meta property="og:image" content={image} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="For teens (13–18): make an explorable, get free prizes!" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={fullTitle} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={image} />
</svelte:head>
