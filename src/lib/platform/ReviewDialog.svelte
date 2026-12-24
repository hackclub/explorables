<script lang="ts">
	import { enhance } from '$app/forms';
	import { HOURS_MAX, JUSTIFICATION_MAX, REASON_MAX, TOKENS_MAX } from '#lib/shipping.ts';
	import { clearDraft, saveDraft } from './form-draft.ts';

	let {
		decision,
		publicId,
		title,
		facts,
		tracked,
		action
	}: {
		decision: 'approved' | 'sent_back';
		publicId: string;
		title: string;
		facts: string;
		tracked: boolean;
		action: string;
	} = $props();

	const id = $props.id();
	let dialog: HTMLDialogElement | undefined = $state();
	let problem = $state('');
	const label = $derived(decision === 'approved' ? 'Approve' : 'Send back');
	const key = $derived(`review-draft:${decision}:${publicId}`);
</script>

<button type="button" class="review-dialog-open" onclick={() => dialog?.showModal()}>{label}</button>

<dialog bind:this={dialog} class="review-dialog" aria-labelledby="review-{id}-heading" closedby="any">
	<h2 id="review-{id}-heading">{label}</h2>
	<p class="review-dialog-about">
		<strong>{title}</strong>{#if facts}<span>{facts}</span>{/if}
	</p>
	<form
		method="post"
		{action}
		use:enhance={() =>
			async ({ result, update }) => {
				problem = result.type === 'failure' ? String(result.data?.review ?? '') : '';
				if (result.type === 'success') {
					clearDraft(key);
					dialog?.close();
				}
				await update({ reset: false });
			}}
		{@attach saveDraft(key)}
	>
		<input type="hidden" name="decision" value={decision} />
		{#if decision === 'approved'}
			<div class="review-dialog-numbers">
				<div class="platform-field">
					<label for="review-{id}-hours">Override Hours Spent</label>
					<input id="review-{id}-hours" name="hours" type="number" min="0.01" max={HOURS_MAX} step="0.01" required />
				</div>
				<div class="platform-field">
					<label for="review-{id}-tokens">Tokens</label>
					<input id="review-{id}-tokens" name="tokens" type="number" min="0" max={TOKENS_MAX} value="1" required />
				</div>
			</div>
			<div class="platform-field">
				<label for="review-{id}-features">Specific Technical Features</label>
				<textarea id="review-{id}-features" name="technical_features" maxlength={JUSTIFICATION_MAX} rows="3" required
				></textarea>
			</div>
			<div class="platform-field">
				<label for="review-{id}-justification">
					{tracked ? 'Additional Justification' : 'Alternate Tracking Method'}
				</label>
				<textarea id="review-{id}-justification" name="justification" maxlength={JUSTIFICATION_MAX} rows="3" required
				></textarea>
			</div>
			<div class="platform-field">
				<label for="review-{id}-deflation">
					Deflation Justification <span class="platform-field-hint">(optional)</span>
				</label>
				<textarea id="review-{id}-deflation" name="deflation" maxlength={JUSTIFICATION_MAX} rows="1"></textarea>
			</div>
		{:else}
			<div class="platform-field">
				<label for="review-{id}-reason">Why, shown to them</label>
				<textarea id="review-{id}-reason" name="reason" maxlength={REASON_MAX} rows="3" required></textarea>
			</div>
		{/if}
		{#if problem}<p class="platform-field-error" role="alert">{problem}</p>{/if}
		<div class="review-dialog-actions">
			<button
				type="button"
				class="platform-button platform-button--small platform-button--quiet"
				onclick={() => dialog?.close()}
			>
				Not yet
			</button>
			<button class="platform-button platform-button--small">{label}</button>
		</div>
	</form>
</dialog>

<style>
	.review-dialog-open {
		height: 1.75rem;
		padding: 0 0.75rem;
		border: 0;
		border-radius: 999px;
		background: #fff;
		color: var(--ink);
		font: inherit;
		font-weight: 700;
		line-height: 1;
		cursor: pointer;
	}
	.review-dialog {
		box-sizing: border-box;
		width: min(44rem, 100% - 2.5rem);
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
	.review-dialog::backdrop {
		background: rgb(20 32 68 / 35%);
	}
	.review-dialog h2 {
		margin: 0 0 0.5rem;
		font: 400 2rem/1.1 var(--font-heading);
	}
	.review-dialog-about {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1rem;
		margin: 0 0 1.25rem;
	}
	.review-dialog form {
		margin: 0;
	}
	.review-dialog-numbers {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 12rem));
		gap: 1rem;
	}
	.review-dialog .platform-field textarea {
		field-sizing: content;
		min-height: 0;
	}
	.review-dialog-actions {
		display: flex;
		justify-content: flex-end;
		gap: 1rem;
	}
</style>
