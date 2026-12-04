<script lang="ts">
	import { page } from '$app/state';
	import Head from '#lib/components/Head.svelte';
	import FormPage from '#lib/platform/FormPage.svelte';

	const title = $derived(page.status === 404 ? 'Nothing here' : 'Something went wrong');
</script>

<Head {title} />
<FormPage labelledby="error-heading">
	<h1 id="error-heading">{title}</h1>
	<p>{page.error?.message}</p>
	<p><a href="/explore">Back to Explore</a></p>
</FormPage>
