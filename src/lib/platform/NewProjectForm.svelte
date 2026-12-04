<script lang="ts">
	import { applyAction, enhance } from '$app/forms';
	import { PROJECT_MAX } from '#lib/project-form.ts';

	let { title = '', problem, cancel }: { title?: string; problem?: string; cancel?: () => void } = $props();
	let error = $derived(problem);
	let busy = $state(false);
	const id = $props.id();
</script>

<form
	method="post"
	action="/projects/new"
	use:enhance={({ cancel: stop }) => {
		if (busy) return stop();
		busy = true;
		return async ({ result }) => {
			busy = false;
			if (result.type === 'failure') {
				error = typeof result.data?.problem === 'string' ? result.data.problem : undefined;
				return;
			}
			if (result.type === 'redirect') cancel?.();
			await applyAction(result);
		};
	}}
>
	<div class="field">
		<label for={id}>Title</label>
		<input
			{id}
			name="title"
			type="text"
			value={title}
			maxlength={PROJECT_MAX.title}
			required
			aria-invalid={error ? 'true' : undefined}
			aria-describedby={error ? `${id}-error` : `${id}-hint`}
		/>
		{#if error}<span class="field-error" id="{id}-error" role="alert">{error}</span>
		{:else}<span class="field-hint" id="{id}-hint">You can change it later.</span>{/if}
	</div>
	<p class="new-project-tutorial">New to coding? <a href="/tutorial">Try our beginner tutorial first.</a></p>
	<div class={['actions', { 'new-project-actions': cancel }]}>
		{#if cancel}<button type="button" class="platform-text-button" onclick={cancel}>Cancel</button>{/if}
		<button class="button button--small" disabled={busy}>Create</button>
	</div>
</form>

<style>
	.new-project-tutorial {
		margin: 1rem 0 0;
		font-size: 0.9375rem;
	}
	.new-project-tutorial a {
		color: var(--blue);
		text-underline-offset: 0.15em;
	}
	.new-project-actions {
		justify-content: flex-end;
		gap: 0.75rem;
		margin-top: 1.25rem;
	}
</style>
