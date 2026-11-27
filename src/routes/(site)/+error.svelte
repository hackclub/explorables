<script lang="ts">
	import { page } from '$app/state';
	import Head from '#lib/components/Head.svelte';

	const title = $derived(page.status === 404 ? 'Page not found' : 'Something went wrong');
</script>

<Head {title} />
<h1>{title}</h1>
{#if page.status !== 404}<p>{page.error?.message}</p>{/if}
