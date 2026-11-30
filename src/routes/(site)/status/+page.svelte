<script lang="ts">
	import { enhance } from '$app/forms';
	import ErrorSummary from '#lib/components/ErrorSummary.svelte';
	import Head from '#lib/components/Head.svelte';
	import LoginButton from '#lib/components/LoginButton.svelte';
	import ProfileFields from '#lib/components/ProfileFields.svelte';
	import { Program } from '#lib/program.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const errors = $derived(form?.errors ?? {});
</script>

<Head title="Your signup" />
<h1>Your signup</h1>

{#if !data.user}
	<p>Log in with the email you signed up with.</p>
	<LoginButton returnTo="/status" />
{:else if !data.signup}
	<p>
		No signup for <strong>{data.user.email}</strong>. <a href="/signup">Sign up</a>, or log out and use the email you
		signed up with.
	</p>
{:else}
	{#if data.saved && !form}<p role="status">Saved.</p>{/if}

	<h2>You're signed up</h2>
	<p>We'll email <strong>{data.signup.email}</strong> when the {Program.NAME} launches on {Program.LAUNCH_DATE}.</p>
	<!-- The saved values, even while showing an edit that didn't validate. -->
	<ul>
		<li>Project: <a href={data.signup.project_url}>{data.signup.project_url}</a></li>
		<li>Stickers: {data.signup.stickers ? 'requested' : 'not requested'}</li>
	</ul>

	<h2>Edit</h2>
	<form method="post" use:enhance>
		<ErrorSummary {errors} />
		<ProfileFields values={form?.input ?? data.signup} {errors} />
		<button type="submit">Save</button>
	</form>
{/if}
