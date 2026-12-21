<script lang="ts">
	import { tick } from 'svelte';
	import { enhance } from '$app/forms';
	import { FLAG_MAX, type Flag, normalizeFlag } from '#lib/flags.ts';
	import FlagPill from './FlagPill.svelte';
	import type { SubmitFunction } from '$app/forms';

	let {
		flags,
		suggestions,
		action,
		labelledby
	}: {
		flags: Flag[];
		suggestions: { flag: string; common: boolean }[];
		action: (name: string) => string;
		labelledby: string;
	} = $props();

	let text = $state('');
	let input: HTMLInputElement | undefined = $state();
	let addForm: HTMLFormElement | undefined = $state();
	let adding = $state('');
	const typed = $derived(normalizeFlag(text));
	const unused = $derived(suggestions.filter(({ flag }) => !flags.some((f) => f.flag === flag)));
	const completion = $derived(
		typed ? (unused.find(({ flag }) => flag.startsWith(typed) && flag !== typed)?.flag ?? '') : ''
	);
	const offered = $derived(unused.filter(({ common }) => common).map(({ flag }) => flag));
	const rest = $derived(completion && text.toLowerCase() === typed ? completion.slice(typed.length) : '');

	async function add(flag: string) {
		adding = flag;
		text = '';
		await tick();
		addForm?.requestSubmit();
	}
	function keydown(event: KeyboardEvent) {
		if (event.key === 'Enter') {
			event.preventDefault();
			const flag = completion && rest ? completion : typed;
			if (flag) add(flag);
		} else if (event.key === 'Tab' && rest) {
			event.preventDefault();
			text = completion;
		} else if (event.key === 'Escape') {
			text = '';
		}
	}
	const added: SubmitFunction =
		() =>
		async ({ update }) => {
			await update({ reset: false });
			adding = '';
			input?.focus();
		};
	const removed: SubmitFunction =
		() =>
		({ update }) =>
			update({ reset: false });
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="flag-box" onclick={(event) => !(event.target as Element).closest('button') && input?.focus()}>
	{#each flags as flag (flag.id)}
		<FlagPill {flag}>
			<form method="post" action={action('unflag')} use:enhance={removed}>
				<input type="hidden" name="id" value={flag.id} />
				<button class="flag-remove" aria-label="Remove {flag.flag}">
					<svg viewBox="0 0 10 10" width="8" height="8" aria-hidden="true">
						<path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
					</svg>
				</button>
			</form>
		</FlagPill>
	{/each}
	<form class="flag-type" method="post" action={action('flag')} use:enhance={added} bind:this={addForm}>
		<input type="hidden" name="flag" value={adding} />
		<span class="flag-mirror" aria-hidden="true">{text}</span>
		<input
			class="flag-input"
			size="1"
			bind:this={input}
			bind:value={text}
			onkeydown={keydown}
			maxlength={FLAG_MAX}
			autocomplete="off"
			spellcheck="false"
			aria-labelledby={labelledby}
		/>
		<span class="flag-ghost" aria-hidden="true">{rest}</span>
	</form>
</div>
{#if offered.length}
	<ul class="flag-offered">
		{#each offered as name (name)}
			<li>
				<button type="button" onmousedown={(event) => event.preventDefault()} onclick={() => add(name)}>{name}</button>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.flag-box {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.3rem;
		min-height: 2.25rem;
		padding: 0.3rem;
		border: 1px solid #8aa3bd;
		border-radius: 0.5rem;
		background: #fff;
		cursor: text;
	}
	.flag-box:focus-within {
		outline: 2px solid var(--blue);
		outline-offset: -1px;
	}
	.flag-box form {
		display: contents;
	}
	.flag-remove {
		display: grid;
		place-items: center;
		width: 1rem;
		height: 1rem;
		margin-right: -0.2rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		color: inherit;
		cursor: pointer;
	}
	.flag-remove:hover {
		background: rgb(0 0 0 / 12%);
	}
	.flag-box .flag-type {
		display: inline-grid;
		flex: 1;
		grid-template-columns: auto 1fr;
		min-width: 4rem;
		font-size: 0.875rem;
		line-height: 1.375rem;
	}
	.flag-mirror,
	.flag-input {
		grid-area: 1 / 1;
		min-width: 1px;
		padding: 0;
		font: inherit;
		white-space: pre;
	}
	.flag-mirror {
		visibility: hidden;
	}
	.flag-input {
		width: 100%;
		border: 0;
		outline: 0;
		background: none;
	}
	.flag-offered {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
		margin: 0.3rem 0 0;
		padding: 0;
		list-style: none;
	}
	.flag-offered button {
		height: 1.375rem;
		padding: 0 0.5rem;
		border: 1px dashed #8aa3bd;
		border-radius: 999px;
		background: #fff;
		font: inherit;
		font-size: 0.8125rem;
		line-height: 1;
		cursor: pointer;
	}
	.flag-offered button:hover {
		border-style: solid;
		background: var(--light-blue);
	}
	.flag-ghost {
		grid-area: 1 / 2;
		color: rgb(0 0 0 / 40%);
		white-space: pre;
		pointer-events: none;
	}
</style>
