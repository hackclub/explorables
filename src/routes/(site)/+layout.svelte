<script lang="ts">
	import Header from '#lib/components/Header.svelte';
	import type { LayoutProps } from './$types';

	// Every page except the landing page (which brings its own header and hero): the account nav, then the page.
	let { children }: LayoutProps = $props();
</script>

<Header />
<main>
	{@render children()}
</main>
