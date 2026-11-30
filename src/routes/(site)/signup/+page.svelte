<script lang="ts">
	import { enhance } from '$app/forms';
	import ErrorSummary from '#lib/components/ErrorSummary.svelte';
	import Head from '#lib/components/Head.svelte';
	import ProfileFields from '#lib/components/ProfileFields.svelte';
	import TextField from '#lib/components/TextField.svelte';
	import { type Errors, MAX_LENGTH, type SignupInput } from '#lib/signup-form.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// What to show in the fields: what was just submitted (after a problem), else the starting values.
	const values: Pick<SignupInput, 'email' | 'project_link' | 'age_confirmed'> = $derived(
		form?.input ?? { email: data.email, project_link: '', age_confirmed: false }
	);
	const errors: Errors = $derived(form?.errors ?? {});
	const attribution = $derived(form?.attribution ?? data.attribution);
</script>

<Head title="Get free stickers" />
<h1>Get free stickers</h1>
<p>
	Submit the link to your Hour of AI project, and we'll send you stickers and swag, <strong>
		completely for free
	</strong>
	:)
</p>

<form method="post" use:enhance>
	<ErrorSummary {errors} />
	{#if form?.duplicate}
		<p role="alert">Already signed up. <a href="/status">Log in</a> to see or edit it.</p>
	{/if}

	{#each Object.entries(attribution) as [key, value] (key)}<input type="hidden" name={key} {value} />{/each}

	<ProfileFields {values} {errors}>
		{#snippet beforeProject()}
			<TextField
				field="email"
				type="email"
				label="Email"
				value={data.user?.email ?? values.email}
				error={errors.email}
				autocomplete="email"
				maxlength={MAX_LENGTH.email}
				required
				readonly={Boolean(data.user)}
				hint={data.user ? fromLogin : undefined}
			/>
		{/snippet}
		{#snippet afterProject()}
			<p>
				<input
					id="signup_age_confirmed"
					name="age_confirmed"
					type="checkbox"
					value="1"
					checked={values.age_confirmed}
					required
					aria-invalid={errors.age_confirmed ? 'true' : undefined}
					aria-describedby={errors.age_confirmed ? 'signup_age_confirmed_error' : undefined}
				/>
				<label for="signup_age_confirmed">I'm 13&ndash;18</label>
				{#if errors.age_confirmed}<span id="signup_age_confirmed_error">{errors.age_confirmed}</span>{/if}
			</p>
		{/snippet}
	</ProfileFields>

	<p>Signing up adds you to the Hack Club mailing list.</p>

	<button type="submit">Sign up</button>
</form>

{#snippet fromLogin()}From your Hack Club login.{/snippet}
