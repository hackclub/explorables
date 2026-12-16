<script lang="ts">
	import { enhance } from '$app/forms';

	let {
		project,
		label = 'Ship it!'
	}: {
		project: { title: string; thumbnailUrl: string | null; playUrl: string; sourceUrl: string };
		label?: string;
	} = $props();

	const id = $props.id();
	let dialog: HTMLDialogElement | undefined = $state();
	// invoker commands need safari 26.2
	const invokers = typeof HTMLButtonElement !== 'undefined' && 'command' in HTMLButtonElement.prototype;
</script>

<button
	type="button"
	class="platform-button platform-button--small"
	command="show-modal"
	commandfor="ship-{id}"
	onclick={() => invokers || dialog?.showModal()}
>
	{label}
</button>

<dialog bind:this={dialog} id="ship-{id}" class="ship-dialog" aria-labelledby="ship-{id}-heading" closedby="any">
	<h2 id="ship-{id}-heading">Ship it?</h2>
	{#if project.thumbnailUrl}
		<img class="ship-dialog-thumb" src={project.thumbnailUrl} alt="" width="600" height="400" />
	{/if}
	<p class="ship-dialog-title">{project.title}</p>
	<dl class="ship-dialog-links">
		<dt>Play</dt>
		<dd><a href={project.playUrl} target="_blank" rel="noopener">{project.playUrl}</a></dd>
		<dt>Source</dt>
		<dd><a href={project.sourceUrl} target="_blank" rel="noopener">{project.sourceUrl}</a></dd>
	</dl>
	<form
		method="post"
		action="?/ship"
		use:enhance={() =>
			async ({ update }) => {
				dialog?.close();
				await update();
			}}
	>
		<button
			type="button"
			class="platform-button platform-button--small platform-button--quiet"
			command="close"
			commandfor="ship-{id}"
			onclick={() => invokers || dialog?.close()}
		>
			Not yet
		</button>
		<button class="platform-button platform-button--small">Ship it!</button>
	</form>
</dialog>

<style>
	.ship-dialog {
		box-sizing: border-box;
		width: min(26rem, 100% - 2.5rem);
		max-width: none;
		padding: 1.5rem 1.75rem 1.75rem;
		border: 2px solid var(--ink);
		border-radius: 1rem;
		background: #fff;
		color: var(--ink);
		box-shadow: 8px 8px 0 var(--navy);
		font: 1rem/1.5 var(--font-body);
		text-align: left;
	}
	.ship-dialog::backdrop {
		background: rgb(20 32 68 / 35%);
	}
	.ship-dialog h2 {
		margin: 0 0 1rem;
		font: 400 2rem/1.1 var(--font-heading);
	}
	.ship-dialog-thumb {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 3 / 2;
		object-fit: cover;
		border: 2px solid var(--ink);
		border-radius: var(--radius);
	}
	.ship-dialog-title {
		margin: 0.75rem 0 0.5rem;
		font-weight: 700;
	}
	.ship-dialog-links {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.25rem 0.75rem;
		margin: 0 0 1.25rem;
		font-size: 0.9rem;
	}
	.ship-dialog-links dt {
		font-weight: 700;
	}
	.ship-dialog-links dd {
		overflow: hidden;
		margin: 0;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ship-dialog form {
		display: flex;
		justify-content: flex-end;
		gap: 1rem;
		margin: 0;
	}
</style>
