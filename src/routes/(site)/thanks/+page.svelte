<script lang="ts">
	import { page } from '$app/state';
	import Head from '#lib/components/Head.svelte';
	import { Program } from '#lib/program.ts';

	const stickers = $derived(page.url.searchParams.get('stickers') === '1');
</script>

<Head title="Thanks for submitting!" />
<h1>Thanks for submitting!</h1>
{#if stickers}
	<p>We'll check out your Hour of AI project and send your stickers to the address you gave us.</p>
{:else}
	<p>We'll check out your Hour of AI project and email you about sending your stickers.</p>
{/if}
{#if page.data.platform}
	<p>The {Program.NAME} is open! <a href="/explore">Start building</a>.</p>
{:else}
	<p>The {Program.NAME} launches on {Program.LAUNCH_DATE}, and we'll email you then too.</p>
{/if}
