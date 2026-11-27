<script lang="ts">
	import { page } from '$app/state';
	import { Program } from '#lib/program.ts';

	// The page's <title>, description and link previews (Slack, Discord, iMessage...). Every page renders one. Only the
	// landing page is for search engines for now; the rest (signup, status, admin...) aren't public pages yet.
	let { title }: { title?: string } = $props();

	const fullTitle = $derived(title ? `${title} | ${Program.NAME}` : Program.NAME);
	// Absolute, from the request's own host, which hooks.server.ts only allows for our domains.
	const url = $derived(new URL(page.url.pathname, page.url.origin).href);
</script>

<svelte:head>
	<title>{fullTitle}</title>
	<meta name="description" content={Program.DESCRIPTION} />
	{#if page.route.id !== '/'}<meta name="robots" content="noindex" />{/if}

	<meta property="og:site_name" content={Program.NAME} />
	<meta property="og:type" content="website" />
	<meta property="og:title" content={fullTitle} />
	<meta property="og:description" content={Program.DESCRIPTION} />
	<meta property="og:url" content={url} />
	<meta name="twitter:card" content="summary" />
	<meta name="twitter:title" content={fullTitle} />
	<meta name="twitter:description" content={Program.DESCRIPTION} />
</svelte:head>
