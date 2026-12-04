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
	<h1 id="settings-heading">Edit your profile</h1>
	<form method="post" action="?/profile">
		<div class="field">
			<label for="username">Username</label>
			<input
				id="username"
				name="username"
				type="text"
				value={form?.username ?? data.username}
				minlength="3"
				maxlength="20"
				pattern="[A-Za-z0-9_\-]+"
				required
				aria-invalid={form?.problems?.username ? 'true' : undefined}
				aria-describedby={form?.problems?.username ? 'username_error' : undefined}
			/>
			{#if form?.problems?.username}<span class="field-error" id="username_error">{form.problems.username}</span>{/if}
		</div>
		<div class="field">
			<label for="bio">About me</label>
			<textarea
				id="bio"
				name="bio"
				maxlength="500"
				aria-invalid={form?.problems?.bio ? 'true' : undefined}
				aria-describedby={form?.problems?.bio ? 'bio_error' : 'bio_hint'}>{form?.bio ?? data.bio}</textarea
			>
			<span class="field-hint" id="bio_hint">Skip personal details like your school or full name</span>
			{#if form?.problems?.bio}<span class="field-error" id="bio_error">{form.problems.bio}</span>{/if}
		</div>
		<div class="field">
			<label for="location">Location <span class="field-hint">(optional)</span></label>
			<input
				id="location"
				name="location"
				type="text"
				value={form?.location ?? data.location}
				maxlength="60"
				aria-invalid={form?.problems?.location ? 'true' : undefined}
				aria-describedby={form?.problems?.location ? 'location_error' : undefined}
			/>
			{#if form?.problems?.location}<span class="field-error" id="location_error">{form.problems.location}</span>{/if}
		</div>
		<AddressBox
			legend="Shipping address"
			values={form?.shipping ?? data.shipping}
			errors={form?.shippingErrors ?? {}}
		/>
		{#if data.projects.length}
			<div class="field">
				<label for="featured_project_id">Featured project</label>
				<select id="featured_project_id" name="featured_project_id">
					<option value="">Your newest</option>
					{#each data.projects as project (project.id)}
						<option value={project.id} selected={project.id === data.featuredProjectId}>{project.title}</option>
					{/each}
				</select>
			</div>
		{/if}
		<div class="actions">
			<button class="button">Save</button>
			<a href="/users/{data.username}">Cancel</a>
		</div>
	</form>
	{#if data.slack}
		<h2 id="slack">Slack</h2>
		{#if data.slack.connected}
			<form method="post" action="?/disconnectSlack" use:enhance>
				<button class="button button--small button--quiet">Disconnect Slack</button>
			</form>
		{:else}
			<form method="post" action="/slack/connect">
				<input type="hidden" name="next" value="/settings#slack" />
				<button class="button button--small">Connect Slack</button>
			</form>
		{/if}
	{/if}
	{#if data.signup}
		<h2 id="signup">Your signup</h2>
		<form method="post" action="?/signup" class="signup-fields" use:enhance>
			<ErrorSummary errors={form?.signupErrors ?? {}} />
			<ProfileFields values={form?.signupInput ?? data.signup} errors={form?.signupErrors ?? {}} />
			<div class="actions">
				<button class="button">Save</button>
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
