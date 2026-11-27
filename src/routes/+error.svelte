<script lang="ts">
	import { page } from '$app/state';
	import Head from '#lib/components/Head.svelte';
	import Header from '#lib/components/Header.svelte';

	// Errors outside the (site) pages, like an unknown address.
	const title = $derived(page.status === 404 ? 'Page not found' : 'Something went wrong');
</script>

<Head {title} />
<Header />
<main>
	<h1>{title}</h1>
	{#if page.status !== 404}<p>{page.error?.message}</p>{/if}
</main>
