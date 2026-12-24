<script lang="ts">
	import EasternTime from '#lib/components/EasternTime.svelte';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { FILTER_PARAMS, type Flag, type HistoryEvent, REVIEW_NOTE_MAX } from '#lib/flags.ts';
	import { actionWith, linkWith } from '#lib/links.ts';
	import { HOURS_MAX, JUSTIFICATION_MAX, REASON_MAX, TOKENS_MAX } from '#lib/shipping.ts';
	import FlagBox from './FlagBox.svelte';
	import PopMenu from './PopMenu.svelte';
	import type { SubmitFunction } from '$app/forms';

	type Ship = {
		decision: 'approved' | 'sent_back' | null;
		reason: string | null;
		hours: number | null;
		tokens: number | null;
		hoursSpent: number | null;
		aiDeclaration: string | null;
		comments: string | null;
	};
	let {
		review,
		title,
		playUrl,
		sourceUrl,
		ship,
		authors,
		problem
	}: {
		review: {
			flags: Flag[];
			flagSuggestions: { flag: string; common: boolean }[];
			note: { text: string; by: string | null; at: string } | null;
			history: HistoryEvent[];
			others: { publicId: string; title: string; at: string; hoursSpent: number | null; decision: string | null }[];
			hackatime: { projects: string[]; seconds: number; at: string } | null;
			nav: { previous: string | null; next: string | null; position: number | null; total: number };
		};
		title: string;
		playUrl: string;
		sourceUrl: string;
		ship: Ship | null;
		authors: { username: string; contribution: string | null }[];
		problem: { flag?: string; review?: string; undo?: string };
	} = $props();

	const action = (name: string) => actionWith(page.url, name);
	const link = (id: string) => linkWith(page.url, { edit: null }, `/projects/${id}`);
	const closed = Object.fromEntries(['review', ...FILTER_PARAMS].map((key) => [key, null]));
	const hackatimeHours = $derived(Math.round((review.hackatime?.seconds ?? 0) / 360) / 10);
	const keep: SubmitFunction =
		() =>
		({ update }) =>
			update({ reset: false });

	let allHistory = $state(false);
	let allOthers = $state(false);
	let noteForm: HTMLFormElement | undefined = $state();
	let noteText = $derived(review.note?.text ?? '');
	let saved = $derived(review.note?.text ?? '');
	const saveNote = () => {
		if (noteText.trim() !== saved.trim()) noteForm?.requestSubmit();
	};
	const noteSaved: SubmitFunction =
		() =>
		async ({ result, update }) => {
			if (result.type === 'success') saved = noteText;
			else await update({ reset: false });
		};
</script>

<section class="review-bar" aria-label="Review">
	<div class="review-head">
		<div class="review-strip platform-page-width">
			<nav class="review-nav" aria-label="Review queue">
				{#if review.nav.previous}
					<a href={link(review.nav.previous)}>Previous</a>
				{:else}
					<span class="review-off" aria-disabled="true">Previous</span>
				{/if}
				<span class="review-position">
					{review.nav.position ? `${review.nav.position} of ${review.nav.total}` : `${review.nav.total} in list`}
				</span>
				{#if review.nav.next}
					<a href={link(review.nav.next)}>Next</a>
				{:else}
					<span class="review-off" aria-disabled="true">Next</span>
				{/if}
				<a href={linkWith(page.url, { review: null, edit: null }, '/admin/projects')}>Back to list</a>
			</nav>
			<p class="review-facts">
				{#if ship?.hoursSpent != null}<span>{ship.hoursSpent}h claimed</span>{/if}
				{#if review.hackatime && hackatimeHours}<span title={review.hackatime.projects.join(', ')}>
						{hackatimeHours}h on Hackatime
					</span>{/if}
			</p>
			<div class="review-actions">
				{#if ship?.decision === 'approved'}
					<span>Approved: {ship.hours}h, {ship.tokens} tokens</span>
				{:else if ship?.decision === 'sent_back'}
					<span>Sent back</span>
					<form method="post" action={action('undoSendBack')} use:enhance={keep}>
						<button class="review-undo">Undo</button>
					</form>
				{:else if ship}
					<PopMenu label="Approve" class="review-pop-button" open={Boolean(problem.review)}>
						<form class="review-form review-approve" method="post" action={action('review')} use:enhance={keep}>
							<input type="hidden" name="decision" value="approved" />
							<label>
								Hours <input name="hours" type="number" min="0.01" max={HOURS_MAX} step="0.01" required />
							</label>
							<label>Tokens <input name="tokens" type="number" min="0" max={TOKENS_MAX} value="1" required /></label>
							<label>
								Technical features
								<textarea name="technical_features" maxlength={JUSTIFICATION_MAX} rows="4" required></textarea>
							</label>
							<label>
								Why these hours
								<textarea name="justification" maxlength={JUSTIFICATION_MAX} rows="4" required></textarea>
							</label>
							<label>
								Why fewer than tracked
								<textarea name="deflation" maxlength={JUSTIFICATION_MAX} rows="2"></textarea>
							</label>
							<button>Approve</button>
							{#if problem.review}<p class="review-problem" role="alert">{problem.review}</p>{/if}
						</form>
					</PopMenu>
					<PopMenu label="Send back" class="review-pop-button">
						<form class="review-form" method="post" action={action('review')} use:enhance={keep}>
							<input type="hidden" name="decision" value="sent_back" />
							<label>
								Why, shown to them <textarea name="reason" maxlength={REASON_MAX} rows="4" required></textarea>
							</label>
							<button>Send back</button>
						</form>
					</PopMenu>
				{:else}
					<span>Not shipped</span>
				{/if}
				<a
					class="review-close"
					href={linkWith(page.url, closed)}
					data-sveltekit-reset="false"
					aria-label="Close review"
				>
					<svg viewBox="0 0 10 10" width="12" height="12" aria-hidden="true">
						<path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
					</svg>
				</a>
			</div>
		</div>
	</div>

	<div class="review-columns platform-page-width">
		<div class="review-column">
			<h2 class="review-title">{title}</h2>
			{#if problem.undo}<p class="review-problem" role="alert">{problem.undo}</p>{/if}
			{#each [['Play', playUrl], ['Source', sourceUrl]] as [label, url] (label)}
				{#if url}
					<p class="review-url">
						<strong>{label}:</strong>
						<a href={url} target="_blank" rel="noopener">{url.replace(/^https?:\/\//, '')}</a>
					</p>
				{/if}
			{/each}
			{#if ship?.aiDeclaration}<p><strong>AI:</strong> {ship.aiDeclaration}</p>{/if}
			{#if ship?.comments}<p><strong>Comments:</strong> {ship.comments}</p>{/if}
			{#if ship?.decision === 'sent_back' && ship.reason}<p><strong>Sent back:</strong> {ship.reason}</p>{/if}
			{#if authors.length > 1}
				{#each authors as author (author.username)}
					<p><strong>{author.username}:</strong> {author.contribution ?? 'no answer yet'}</p>
				{/each}
			{/if}
			<h2>Their other ships</h2>
			{#if review.others.length}
				<ul class="review-list">
					{#each allOthers ? review.others : review.others.slice(0, 5) as other (other.publicId)}
						<li>
							<a href={link(other.publicId)}>{other.title}</a>
							<span class="review-quiet">
								<EasternTime at={other.at} />{other.hoursSpent != null ? `, ${other.hoursSpent}h` : ''}
							</span>
						</li>
					{/each}
				</ul>
				{#if !allOthers && review.others.length > 5}
					<button class="review-more" type="button" onclick={() => (allOthers = true)}>Show all</button>
				{/if}
			{:else}
				<p class="review-quiet">None.</p>
			{/if}
		</div>

		<div class="review-column">
			<h2 id="review-flags">Flags</h2>
			<FlagBox flags={review.flags} suggestions={review.flagSuggestions} {action} labelledby="review-flags" />
			{#if problem.flag}<p class="review-problem" role="alert">{problem.flag}</p>{/if}
			<form class="review-note" method="post" action={action('note')} use:enhance={noteSaved} bind:this={noteForm}>
				<label for="review-note">Notes</label>
				<textarea
					id="review-note"
					name="note"
					rows="3"
					maxlength={REVIEW_NOTE_MAX}
					bind:value={noteText}
					onblur={saveNote}
					onkeydown={(event) => {
						if (event.key === 'Enter' && !event.shiftKey) {
							event.preventDefault();
							saveNote();
						}
					}}></textarea>
				{#if review.note?.by}<p class="review-quiet">{review.note.by}, <EasternTime at={review.note.at} /></p>{/if}
			</form>
		</div>

		<div class="review-column">
			<h2>History</h2>
			<ol class="review-list">
				{#each allHistory ? review.history : review.history.slice(-8) as event, i (i)}
					<li>
						<span>{event.label}{event.detail ? `: ${event.detail}` : ''}</span>
						<span class="review-quiet"><EasternTime at={event.at} /></span>
					</li>
				{/each}
			</ol>
			{#if !allHistory && review.history.length > 8}
				<button class="review-more" type="button" onclick={() => (allHistory = true)}>Show all</button>
			{/if}
		</div>
	</div>
</section>

<style>
	.review-bar {
		background: color-mix(in srgb, var(--magenta) 7%, #fff);
		font-size: 0.875rem;
	}
	.review-head {
		background: var(--magenta);
		color: #fff;
	}
	.review-strip {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 1.25rem;
		padding-block: 0.25rem;
		line-height: 1.75rem;
	}
	.review-nav,
	.review-facts {
		display: flex;
		align-items: center;
		gap: 0.25rem 0.75rem;
		margin: 0;
	}
	.review-nav a,
	.review-off {
		color: #fff;
		font-weight: 700;
	}
	.review-off {
		opacity: 0.45;
	}
	.review-position {
		font-variant-numeric: tabular-nums;
	}
	.review-actions {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-left: auto;
	}
	.review-actions :global(.review-pop-button) {
		height: 1.75rem;
		padding: 0 0.75rem;
		background: #fff;
		color: var(--ink);
		line-height: 1;
	}
	.review-actions form {
		margin: 0;
	}
	.review-undo {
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
	.review-close {
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 50%;
		color: #fff;
	}
	.review-close:hover {
		background: rgb(255 255 255 / 20%);
	}
	.review-form {
		display: grid;
		gap: 0.4rem;
		width: 16rem;
		padding: 0.25rem;
	}
	.review-actions :global(.pop-panel:has(.review-approve)) {
		max-width: none;
	}
	.review-approve {
		grid-template-columns: 1fr 1fr;
		width: min(26rem, 85vw);
	}
	.review-approve > :not(label:has(input)) {
		grid-column: 1 / -1;
	}
	.review-bar label {
		display: grid;
		gap: 0.15rem;
		margin: 0;
		font-weight: 700;
	}
	.review-form input {
		width: 100%;
	}
	.review-form :is(input, textarea, button),
	.review-note textarea {
		padding: 0.3rem 0.5rem;
		border: 1px solid #8aa3bd;
		border-radius: 0.4rem;
		background: #fff;
		font: inherit;
		font-weight: 400;
	}
	.review-form button {
		font-weight: 700;
		cursor: pointer;
	}
	.review-problem {
		margin: 0.25rem 0 0;
		color: var(--magenta);
		font-weight: 700;
	}
	.review-columns {
		display: grid;
		gap: 1rem 2rem;
		padding-block: 0.75rem 1rem;
	}
	@media (width >= 50rem) {
		.review-columns {
			grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) minmax(0, 1fr);
		}
	}
	.review-more {
		padding: 0.25rem 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		font-weight: 700;
		text-decoration: underline;
		cursor: pointer;
	}
	.review-column p {
		margin: 0 0 0.35rem;
		white-space: pre-line;
	}
	.review-column .review-url {
		overflow-wrap: anywhere;
		white-space: normal;
	}
	.review-column h2 {
		margin: 0 0 0.35rem;
		font-family: inherit;
		font-size: 0.8125rem;
	}
	.review-column .review-title {
		font-size: 1rem;
		overflow-wrap: anywhere;
	}
	.review-column h2:not(:first-child) {
		margin-top: 0.6rem;
	}
	.review-note {
		display: grid;
		gap: 0.2rem;
		margin-top: 0.6rem;
	}
	.review-note label {
		font-size: 0.8125rem;
	}
	.review-note textarea {
		resize: vertical;
	}
	.review-quiet {
		color: rgb(0 0 0 / 55%);
	}
	.review-list {
		display: grid;
		gap: 0.2rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.review-list li {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.review-list li > :first-child {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.review-list li > :last-child {
		flex: none;
	}
</style>
