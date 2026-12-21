<script lang="ts">
	import { enhance } from '$app/forms';
	import { HOURS_MAX, SHIP_TEXT_MAX } from '#lib/shipping.ts';

	let {
		project,
		label = 'Ship it!'
	}: {
		project: {
			publicId: string;
			title: string;
			thumbnailUrl: string | null;
			playUrl: string;
			sourceUrl: string;
			ship: { hoursSpent: number | null; aiDeclaration: string | null } | null;
		};
		label?: string;
	} = $props();

	const id = $props.id();
	let dialog: HTMLDialogElement | undefined = $state();
	// invoker commands need safari 26.2
	const invokers = typeof HTMLButtonElement !== 'undefined' && 'command' in HTMLButtonElement.prototype;

	const key = $derived(`ship-draft:${project.publicId}`);
	const FIELDS = ['hours_spent', 'ai_declaration', 'comments'];
	// storage can be blocked or full
	const storage = {
		read: () => {
			try {
				return JSON.parse(localStorage.getItem(key) ?? 'null') as Record<string, string> | null;
			} catch {
				return null;
			}
		},
		write: (value: Record<string, string> | null) => {
			try {
				if (value) localStorage.setItem(key, JSON.stringify(value));
				else localStorage.removeItem(key);
			} catch {}
		}
	};
	function restore(form: HTMLFormElement) {
		const saved = storage.read();
		if (!saved) return;
		for (const name of FIELDS) {
			const field = form.elements.namedItem(name);
			if (
				typeof saved[name] === 'string' &&
				(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)
			) {
				field.value = saved[name];
			}
		}
	}
	function remember(event: Event & { currentTarget: HTMLFormElement }) {
		const data = new FormData(event.currentTarget);
		storage.write(Object.fromEntries(FIELDS.map((name) => [name, String(data.get(name) ?? '')])));
	}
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
	<div class="ship-dialog-project">
		{#if project.thumbnailUrl}
			<img class="ship-dialog-thumb" src={project.thumbnailUrl} alt="" width="600" height="400" />
		{/if}
		<div class="ship-dialog-about">
			<p class="ship-dialog-title">{project.title}</p>
			<dl class="ship-dialog-links">
				<dt>Play</dt>
				<dd><a href={project.playUrl} target="_blank" rel="noopener">{project.playUrl}</a></dd>
				<dt>Source</dt>
				<dd><a href={project.sourceUrl} target="_blank" rel="noopener">{project.sourceUrl}</a></dd>
			</dl>
		</div>
	</div>
	<form
		method="post"
		action="?/ship"
		use:enhance={() =>
			async ({ result, update }) => {
				if (result.type === 'success') storage.write(null);
				dialog?.close();
				await update();
			}}
		oninput={remember}
		{@attach restore}
	>
		<div class="platform-field">
			<label for="ship-{id}-hours">Hours spent</label>
			<span class="ship-dialog-hours">
				<input
					id="ship-{id}-hours"
					name="hours_spent"
					type="number"
					min="0.5"
					max={HOURS_MAX}
					step="0.5"
					value={project.ship?.hoursSpent ?? ''}
					aria-describedby="ship-{id}-hours-hint"
					required
				/>
				hours
			</span>
			<span class="platform-field-hint" id="ship-{id}-hours-hint">
				Add up the time everyone on your team spent. Count coding, drawing and design, but not research. It's ok if this
				is just a rough guess. This number is for our records and does not affect your tokens!
			</span>
		</div>
		<div class="platform-field">
			<label for="ship-{id}-ai">How did you use AI?</label>
			<textarea
				id="ship-{id}-ai"
				name="ai_declaration"
				maxlength={SHIP_TEXT_MAX}
				rows="2"
				value={project.ship?.aiDeclaration ?? ''}
				aria-describedby="ship-{id}-ai-hint"
				required></textarea>
			<span class="platform-field-hint" id="ship-{id}-ai-hint">
				Be honest, whether or not you used any. This won't affect your tokens as long as you followed our
				<a href="/submission-guidelines" target="_blank" rel="noopener">guidelines</a>.
			</span>
		</div>
		<div class="platform-field">
			<label for="ship-{id}-comments">Extra comments <span class="platform-field-hint">(optional)</span></label>
			<textarea
				id="ship-{id}-comments"
				name="comments"
				maxlength={SHIP_TEXT_MAX}
				rows="2"
				aria-describedby="ship-{id}-comments-hint"></textarea>
			<span class="platform-field-hint" id="ship-{id}-comments-hint">Anything else you want to tell us?</span>
		</div>
		<div class="ship-dialog-actions">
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
		</div>
	</form>
</dialog>

<style>
	.ship-dialog {
		box-sizing: border-box;
		width: min(34rem, 100% - 2.5rem);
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
	.ship-dialog-project {
		display: flex;
		align-items: center;
		gap: 1rem;
		margin: 0 0 1.5rem;
	}
	.ship-dialog-thumb {
		display: block;
		flex: none;
		width: 7.5rem;
		height: auto;
		aspect-ratio: 3 / 2;
		object-fit: cover;
		border: 2px solid var(--ink);
		border-radius: var(--radius);
	}
	.ship-dialog-about {
		min-width: 0;
	}
	.ship-dialog-title {
		margin: 0 0 0.25rem;
		font-weight: 700;
	}
	.ship-dialog-links {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.125rem 0.75rem;
		margin: 0;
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
		margin: 0;
	}
	.ship-dialog-hours {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.ship-dialog-hours input {
		width: 7rem;
	}
	.ship-dialog .platform-field textarea {
		field-sizing: content;
		min-height: calc(2lh + 1.2rem + 4px);
		max-height: 12rem;
	}
	.ship-dialog-actions {
		display: flex;
		justify-content: flex-end;
		gap: 1rem;
	}
</style>
