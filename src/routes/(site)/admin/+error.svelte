<script lang="ts">
	import { page } from '$app/state';
	import Head from '#lib/components/Head.svelte';
	import LoginButton from '#lib/components/LoginButton.svelte';
</script>

<Head title="Admin" />
<h1>Admin</h1>
{#if page.error?.problem === 'not_admin'}
	<p><strong>{page.data.user?.email}</strong> isn't an admin.</p>
{:else if page.error?.problem === 'logged_out'}
	<LoginButton label="Log in" returnTo={page.url.pathname} />
{:else}
	<p>{page.error?.message}</p>
{/if}
