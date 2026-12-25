<script module lang="ts">
	export function openEditor(field: string) {
		const details = document.querySelector<HTMLDetailsElement>(`#edit-${field} > details`);
		const summary = details?.querySelector('summary');
		if (!details || !summary) return;
		summary.focus();
		if (!details.open) summary.click();
	}
</script>

<script lang="ts">
	import { enhance } from '$app/forms';
	import { tick, type Snippet } from 'svelte';
	import pencil from '#lib/assets/images/platform/icon-pencil.svg?raw';
	import plus from '#lib/assets/images/platform/icon-plus.svg?raw';
	import { inlineSvg } from '#lib/inline-svg.ts';

	let {
		field,
		label,
		value = '',
		editable = true,
		empty = !value,
		heading = false,
		inline = heading,
		trigger = `${empty ? 'Add' : 'Edit'} ${label.toLowerCase()}`,
		maxlength,
		type = 'text',
		hint,
		required,
		failure,
		control,
		editActions,
		children,
		class: className
	}: {
		field: string;
		label: string;
		value?: string;
		editable?: boolean;
		empty?: boolean;
		heading?: boolean;
		/** edits in place on one line with no visible label, so nothing around it moves */
		inline?: boolean;
		trigger?: string;
		maxlength?: number;
		type?: 'text' | 'url' | 'textarea';
		hint?: string;
		required?: boolean;
		failure?: { field?: string; value?: string; problem?: string } | null;
		control?: Snippet<[string, string, string | undefined]>;
		editActions?: Snippet<[boolean]>;
		children?: Snippet;
		class?: string;
	} = $props();

	let details: HTMLDetailsElement | undefined = $state();
	let summary: HTMLElement | undefined = $state();
	let version = $state(0);
	let problem = $derived(failure?.field === field ? failure.problem : undefined);
	let submitted = $derived(failure?.field === field ? failure.value : undefined);
	let busy = $state(false);
	const id = $props.id();
	const errorId = $derived(problem ? `${field}_error` : undefined);
	const describedby = $derived([hint && `${field}_hint`, errorId].filter(Boolean).join(' ') || undefined);
	const multiline = $derived(inline && type === 'textarea');
	const beside = $derived(Boolean(children) && !empty);

	function close() {
		if (!details) return;
		details.open = false;
		summary?.focus({ preventScroll: true });
	}
</script>

{#if !editable}
	{@render children?.()}
{:else}
	<div
		class={[
			'inline-edit',
			className,
			{ 'inline-edit--heading': heading, 'inline-edit--inline': inline, 'inline-edit--multiline': multiline }
		]}
		id="edit-{field}"
	>
		{#if beside}<div class="inline-edit-view">{@render children?.()}</div>{/if}
		<details
			bind:this={details}
			open={failure?.field === field}
			ontoggle={async () => {
				if (!details?.open) {
					problem = submitted = undefined;
					version++;
					return;
				}
				await tick();
				if (document.activeElement === summary) details.querySelector<HTMLElement>(`[id="${id}"]`)?.focus();
			}}
		>
			<summary
				class={beside ? 'inline-edit-pencil' : 'inline-edit-add'}
				bind:this={summary}
				title={beside ? trigger : undefined}
			>
				<span class="inline-edit-icon">{@html inlineSvg(empty ? plus : pencil, 'inline-edit-svg')}</span>
				<span class={{ 'visually-hidden': beside }}>{trigger}</span>
			</summary>
			{#key version}
				<form
					method="post"
					enctype="multipart/form-data"
					action="?/edit"
					use:enhance={({ cancel }) => {
						if (busy) return cancel();
						busy = true;
						return async ({ result, update }) => {
							try {
								if (result.type === 'failure' && typeof result.data?.problem === 'string') {
									problem = result.data.problem;
									return;
								}
								// a username change redirects to the new profile URL, which must also close the editor
								const done = result.type === 'success' || result.type === 'redirect';
								await update({ reset: false });
								if (done) close();
							} finally {
								busy = false;
							}
						};
					}}
				>
					<input type="hidden" name="field" value={field} />
					<div class="platform-field">
						<label for={id} class={{ 'visually-hidden': inline }}>{label}</label>
						{#if control}
							{@render control(id, submitted ?? value, errorId)}
						{:else if inline}
							<!-- a textarea sized to its content wraps like the text it replaces, so editing doesn't move it -->
							<textarea
								{id}
								class={['inline-edit-inplace', { 'inline-edit-multiline': multiline }]}
								name={field}
								rows="1"
								value={submitted ?? value}
								{maxlength}
								{required}
								aria-invalid={!!problem || undefined}
								aria-describedby={describedby}
								oninput={(e) => {
									const el = e.currentTarget;
									if (!multiline && el.value.includes('\n')) el.value = el.value.replace(/\n+/g, ' ');
								}}
								onkeydown={(e) => {
									if (e.key !== 'Enter' || (multiline && e.shiftKey)) return;
									e.preventDefault();
									e.currentTarget.form?.requestSubmit();
								}}></textarea>
						{:else if type === 'textarea'}
							<textarea
								{id}
								name={field}
								value={submitted ?? value}
								{maxlength}
								aria-invalid={!!problem || undefined}
								aria-describedby={describedby}></textarea>
						{:else}
							<input
								{id}
								name={field}
								{type}
								value={submitted ?? value}
								{maxlength}
								{required}
								aria-invalid={!!problem || undefined}
								aria-describedby={errorId}
							/>
						{/if}
						{#if hint}<span class="platform-field-hint" id="{field}_hint">{hint}</span>{/if}
						{#if problem}<span class="platform-field-error" id={errorId} role="alert">{problem}</span>{/if}
					</div>
					<div class="platform-actions">
						{@render editActions?.(busy)}
						<button class="platform-text-button inline-edit-cancel" type="button" disabled={busy} onclick={close}>
							Cancel
						</button>
						<button class="platform-button platform-button--small" disabled={busy}>Save</button>
					</div>
				</form>
			{/key}
		</details>
	</div>
{/if}

<style>
	.inline-edit {
		--pencil: 2.5rem;
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
		min-width: 0;
	}
	.inline-edit--heading {
		--pencil: 3rem;
		font-family: var(--font-heading);
		font-weight: 400;
		line-height: 1.1;
	}
	.inline-edit-view {
		min-width: 0;
	}
	.inline-edit-view > :global(*) {
		margin: 0;
	}
	.inline-edit:has(> details[open]) > .inline-edit-view {
		display: none;
	}
	details {
		flex: none;
		min-width: 0;
	}
	details[open] {
		flex: 1 1 100%;
	}
	details[open] > summary {
		display: none;
	}
	summary {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		list-style: none;
		cursor: pointer;
		transition: background-color 150ms;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	@media (hover: hover) {
		summary:hover {
			background: color-mix(in srgb, currentColor 12%, transparent);
		}
	}
	summary:focus-visible {
		outline: 3px solid var(--sky-blue);
		outline-offset: 1px;
	}
	/* centered on the first line of what it edits, which sets the wrapper's font size and line height */
	.inline-edit-pencil {
		justify-content: center;
		width: var(--pencil);
		height: var(--pencil);
		margin-block: calc((1lh - var(--pencil)) / 2);
		border-radius: 50%;
	}
	.inline-edit--heading .inline-edit-pencil :global(.inline-edit-svg) {
		width: 1.875rem;
		height: 1.875rem;
	}
	.inline-edit-add {
		width: fit-content;
		min-height: 2.5rem;
		margin-inline: -0.5rem;
		padding: 0.25rem 0.85rem 0.25rem 0.5rem;
		border-radius: var(--radius);
		font-size: 1.125rem;
		font-weight: 700;
	}
	.inline-edit-icon {
		display: grid;
		place-items: center;
	}
	.inline-edit-icon :global(.inline-edit-svg) {
		width: 1.5rem;
		height: 1.5rem;
		transition:
			rotate var(--spring-duration) var(--spring),
			scale var(--spring-duration) var(--spring);
	}
	@media (hover: hover) {
		.inline-edit-pencil:hover :global(.inline-edit-svg) {
			rotate: -14deg;
			scale: 1.12;
		}
		.inline-edit-add:hover :global(.inline-edit-svg) {
			rotate: 90deg;
		}
	}
	summary:active :global(.inline-edit-svg) {
		scale: 0.88;
		transition-duration: 40ms;
	}
	@media (prefers-reduced-motion: reduce) {
		.inline-edit-icon :global(.inline-edit-svg) {
			transition: none;
		}
	}
	form {
		font-size: 1rem;
		line-height: 1.5;
	}
	form .platform-field {
		margin: 0;
	}
	form .platform-actions {
		justify-content: flex-end;
		gap: 0.75rem;
		margin-top: 0.75rem;
	}
	/* the text stays where it was: same font, padding and border pulled outside it, actions where the pencil was */
	.inline-edit--inline form {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
		font-size: inherit;
		line-height: inherit;
	}
	/* never wider than the text beside its pencil, so it wraps the same when the actions drop below on phones */
	.inline-edit--inline .platform-field {
		flex: 1 1 12rem;
		min-width: 0;
		max-width: calc(100% - var(--pencil) - 0.5rem);
	}
	.platform-field .inline-edit-inplace {
		box-sizing: content-box;
		width: 100%;
		min-height: 0;
		margin: calc(-0.4rem - 2px) calc(-0.75rem - 2px);
		padding: 0.4rem 0.75rem;
		overflow: hidden;
		field-sizing: content;
		resize: none;
		text-wrap: balance;
	}
	.platform-field .inline-edit-multiline {
		text-wrap: inherit;
	}
	/* a paragraph keeps its full width, so the actions go below it */
	.inline-edit--multiline .platform-field {
		flex-basis: 100%;
	}
	.inline-edit--inline.inline-edit--multiline .platform-actions {
		margin: 0.25rem 0 0;
	}
	/* below the textarea's border, which sits outside the text */
	.inline-edit--inline .platform-field-hint {
		margin-top: calc(0.75rem + 2px);
		font: 0.9375rem / 1.5 var(--font-body);
	}
	.inline-edit--inline :is(.platform-actions, .platform-field-error) {
		font: 1rem / 1.5 var(--font-body);
	}
	/* the actions may be taller than the line, so they overhang it instead of growing it */
	.inline-edit--inline .platform-actions {
		margin: -0.5rem 0 -0.5rem 0.75rem;
	}
</style>
