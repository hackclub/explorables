<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import FormPage from '#lib/platform/FormPage.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<Head title="Welcome" />
<FormPage labelledby="welcome-heading">
	<h1 id="welcome-heading">Welcome, explorer!</h1>
	<form method="post">
		<div class="field">
			<label for="username">Username</label>
			<input
				id="username"
				name="username"
				type="text"
				value={form?.username ?? data.suggestion}
				minlength="3"
				maxlength="20"
				pattern="[A-Za-z0-9_\-]+"
				autocomplete="username"
				required
				aria-invalid={form?.problem ? 'true' : undefined}
				aria-describedby={form?.problem ? 'username_error' : 'username_hint'}
			/>
			<span class="field-hint" id="username_hint">
				3-20 letters, numbers, dashes or underscores. Not your full name.
			</span>
			{#if form?.problem}<span class="field-error" id="username_error">{form.problem}</span>{/if}
		</div>
		<div class="actions"><button class="button">Let's go!</button></div>
	</form>
</FormPage>
