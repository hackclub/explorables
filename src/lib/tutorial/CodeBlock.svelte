<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import copyIcon from '#lib/assets/images/platform/icon-copy.svg?raw';
	import { inlineSvg } from '#lib/inline-svg.ts';
	import { annotate, type Note } from './annotate.ts';

	let {
		code,
		notes = [],
		file,
		marked,
		wide = false
	}: {
		code: string;
		/** dotted-underlined parts that explain themselves in the box beside the code */
		notes?: Note[];
		/** shown above the code, like index.html */
		file?: string;
		/** a bit of the code highlighted, like a line to replace */
		marked?: string;
		/** explanations go under the code instead of beside it */
		wide?: boolean;
	} = $props();

	const MARKED = -1;
	const segments = $derived(
		annotate(code, marked ? [...notes, { label: '', text: '', marks: [marked] }] : notes).map((s) =>
			s.note === notes.length ? { ...s, note: MARKED } : s
		)
	);
	// one note is always open; clicking another dotted part switches to it
	let active = $state(0);
	// the notes opened so far, so the ones left keep their bright underline
	const seen = new SvelteSet([0]);
	function open(n: number) {
		active = n;
		seen.add(n);
	}

	let copied = $state(false);
	let copiedTimer: ReturnType<typeof setTimeout> | undefined;
	async function copy() {
		// the clipboard can refuse (an insecure page, a denied permission); then there's nothing to confirm
		if (
			!(await navigator.clipboard?.writeText(code).then(
				() => true,
				() => false
			))
		)
			return;
		copied = true;
		clearTimeout(copiedTimer);
		copiedTimer = setTimeout(() => (copied = false), 1500);
	}
</script>

<figure class={['code-block', { 'has-notes': notes.length, wide }]}>
	<div class="code">
		<div class="code-top">
			{#if file}<span class="code-file">{file}</span>{/if}
			<button class="code-copy" type="button" onclick={copy} title="Copy code">
				{@html inlineSvg(copyIcon, 'code-copy-icon')}
				<span class={{ 'visually-hidden': !copied }} aria-live="polite">{copied ? 'Copied!' : 'Copy code'}</span>
			</button>
		</div>
		<!-- prettier-ignore -->
		<pre><code>{#each segments as segment, i (i)}{#if segment.note === undefined}{segment.text}{:else if segment.note === MARKED}<mark class="code-marked">{segment.text}</mark>{:else}{@const n = segment.note}<button
							type="button"
							class="code-note"
							aria-pressed={active === n}
							class:is-seen={seen.has(n) && active !== n}
							onclick={() => open(n)}>{segment.text}</button>{/if}{/each}</code></pre>
	</div>
	{#if notes.length}
		<!-- every note sits in the same spot, so the box is as tall as the longest one and never resizes -->
		<figcaption class="code-explain" aria-live="polite">
			{#each notes as note, n (n)}
				<div class={['code-explain-note', { 'is-shut': n !== active }]} aria-hidden={n !== active}>
					<code>{note.label}</code>
					<span>{note.text}</span>
					{#if note.closing}<code>{note.closing}</code>{/if}
				</div>
			{/each}
		</figcaption>
	{/if}
</figure>

<style>
	.code-block {
		display: grid;
		gap: 1.75rem;
		margin: 0;
	}
	.code-block.has-notes:not(.wide) {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		align-items: center;
	}
	.code {
		padding: 0.875rem 2.2rem 2.5rem;
		border-radius: var(--radius);
		background: var(--light-blue);
	}
	.code-top {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 1.25rem;
		margin-bottom: 1rem;
		font-family: var(--font-mono);
		font-size: 0.875rem;
	}
	.code-file {
		color: rgb(0 0 0 / 50%);
	}
	.code-copy {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.15rem;
		border: 0;
		border-radius: 0.25rem;
		background: none;
		color: rgb(0 0 0 / 50%);
		font: inherit;
		cursor: pointer;
	}
	.code-block:not(:has(.code-file)) .code-copy {
		margin-left: auto;
	}
	.code-copy:hover {
		color: #000;
	}
	.code-copy:focus-visible {
		outline: 3px solid var(--sky-blue);
	}
	.code-copy :global(.code-copy-icon) {
		width: 1.0625rem;
		height: auto;
	}
	pre {
		margin: 0;
		font-family: var(--font-mono);
		font-size: clamp(0.9375rem, 1.6vw, 1.375rem);
		line-height: 1.45;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	pre code {
		font: inherit;
	}
	.code-note,
	.code-marked {
		border-radius: 0.5rem;
		box-decoration-break: clone;
		-webkit-box-decoration-break: clone;
	}
	.code-note {
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		text-decoration: underline dashed var(--blue) 2px;
		text-underline-offset: 0.3em;
		cursor: pointer;
		transition: background-color 150ms;
	}
	.code-note[aria-pressed='true'] {
		background: rgb(43 112 201 / 40%);
		text-decoration-color: transparent;
	}
	/* a highlighter, unlike anything clickable, so it reads as "this bit" and not as a button */
	.code-marked {
		border-radius: 0.2rem;
		background: var(--highlight, rgb(143 197 92 / 55%));
		color: inherit;
	}
	.code-note:focus-visible {
		outline: 3px solid var(--sky-blue);
		outline-offset: 2px;
	}
	.code-explain {
		display: grid;
		padding: 1.7rem 2.2rem;
		border-radius: var(--radius);
		background: var(--blue);
		color: #fff;
		font-size: clamp(1.125rem, 1.7vw, 1.5rem);
		line-height: 1.2;
	}
	.code-explain span {
		max-width: 28rem;
	}
	.code-explain code {
		font-family: var(--font-mono);
	}
	.code-explain-note {
		display: grid;
		grid-area: 1 / 1;
		align-content: center;
		gap: 1.6rem;
	}
	.code-explain-note.is-shut {
		visibility: hidden;
	}
	/* opened before: the underline fades, like a visited link */
	.code-note.is-seen {
		text-decoration-color: rgb(43 112 201 / 30%);
	}
	.code-note:not([aria-pressed='true']):hover {
		background: rgb(43 112 201 / 15%);
	}
	.wide .code-explain {
		justify-self: center;
		width: min(33rem, 100%);
	}
	@media (width < 50rem) {
		.code-block.has-notes:not(.wide) {
			grid-template-columns: minmax(0, 1fr);
		}
		.code {
			padding-inline: 1.25rem;
		}
		.code-explain {
			padding: 1.25rem;
		}
		.code-explain-note {
			gap: 1rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.code-note {
			transition: none;
		}
	}
</style>
