<script lang="ts">
	import { page } from '$app/state';
	import Head from '#lib/components/Head.svelte';
	import { Program } from '#lib/program.ts';

	// Only a non-identifying flag comes through the URL; nothing about the signup is echoed back.
	const stickers = $derived(page.url.searchParams.get('stickers') === '1');
</script>

<Head title="You're on the waitlist" />
<h1>You're on the waitlist</h1>
<p>We'll email you when Part 2 opens on {Program.PART_2_OPENS}.</p>
{#if stickers}<p>Stickers are on the way.</p>{/if}
<p><a href="/status">Check your status</a> anytime.</p>
