<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import LoginButton from '#lib/components/LoginButton.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Head title="Log in" />
<h1>Log in</h1>
<LoginButton returnTo={data.next} />
