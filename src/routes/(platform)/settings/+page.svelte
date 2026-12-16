<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import { enhance } from '$app/forms';
	import ErrorSummary from '#lib/components/ErrorSummary.svelte';
	import ProfileFields from '#lib/components/ProfileFields.svelte';
	import AddressBox from '#lib/platform/AddressBox.svelte';
	import FormPage from '#lib/platform/FormPage.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<Head title="Settings" />
<FormPage labelledby="settings-heading">
	<h1 id="settings-heading">Settings</h1>
	<form method="post" action="?/shipping" use:enhance>
		<AddressBox
			legend="Shipping address"
			values={form?.shipping ?? data.shipping}
			errors={form?.shippingErrors ?? {}}
		/>
		<div class="platform-actions">
			<button class="platform-button">Save address</button>
			{#if form?.shippingSaved}<span role="status">Saved.</span>{/if}
		</div>
	</form>
	{#if data.slack}
		<h2 id="slack">Slack</h2>
		{#if data.slack.connected}
			<form method="post" action="?/disconnectSlack" use:enhance>
				<button class="platform-button platform-button--small platform-button--quiet">Disconnect Slack</button>
			</form>
		{:else}
			<form method="post" action="/slack/connect">
				<input type="hidden" name="next" value="/settings#slack" />
				<button class="platform-button platform-button--small">Connect Slack</button>
			</form>
		{/if}
	{/if}
	{#if data.signup}
		<h2 id="signup">Your signup</h2>
		<form method="post" action="?/signup" class="signup-fields" use:enhance>
			<ErrorSummary errors={form?.signupErrors ?? {}} />
			<ProfileFields values={form?.signupInput ?? data.signup} errors={form?.signupErrors ?? {}} />
			<div class="platform-actions">
				<button class="platform-button">Save</button>
				{#if form?.signupSaved}<span role="status">Saved.</span>{/if}
			</div>
		</form>
	{/if}
</FormPage>

<style>
	#signup,
	#slack {
		margin-top: 2.5rem;
		padding-top: 2rem;
		border-top: 2px solid var(--light-blue);
	}
	.signup-fields :global(p) {
		margin: 0 0 1.25rem;
	}
	.signup-fields :global(label) {
		display: block;
		margin-bottom: 0.35rem;
		font-weight: 700;
	}
	.signup-fields :global(input) {
		display: block;
		width: 100%;
		padding: 0.6rem 0.75rem;
		border: 2px solid var(--ink);
		border-radius: 0.5rem;
		font: inherit;
	}
	.signup-fields :global(summary) {
		margin-bottom: 1rem;
		font-weight: 700;
		cursor: pointer;
	}
</style>
