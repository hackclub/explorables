<script lang="ts">
	import { MAX_TAGS, parseTags } from '#lib/project-form.ts';

	let {
		id,
		value,
		suggestions,
		invalid,
		describedby
	}: { id: string; value: string; suggestions: string[]; invalid?: boolean; describedby?: string } = $props();

	let tags = $derived(parseTags(value));
	let text = $state('');
	let input: HTMLInputElement | undefined = $state();

	const needle = $derived(parseTags(text)[0] ?? '');
	const offered = $derived(
		suggestions.filter((tag) => !tags.includes(tag) && tag.includes(needle)).slice(0, needle ? 8 : 12)
	);
	const full = $derived(tags.length >= MAX_TAGS);

	function add(raw: string) {
		tags = [...new Set([...tags, ...parseTags(raw)])].slice(0, MAX_TAGS);
		text = '';
		input?.focus();
	}
	function keydown(event: KeyboardEvent) {
		if ((event.key === 'Enter' || event.key === ',') && text.trim()) {
			event.preventDefault();
			add(text);
		} else if (event.key === 'Backspace' && !text && tags.length) tags = tags.slice(0, -1);
	}
</script>

<div class="tag-picker">
	<input type="hidden" name="tags" value={tags.join(', ')} />
	<div class={['tag-box', { 'is-invalid': invalid }]}>
		{#each tags as tag (tag)}
			<span class="tag">
				#{tag}
				<button type="button" onclick={() => (tags = tags.filter((t) => t !== tag))}>
					<svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
						<path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
					</svg>
					<span class="visually-hidden">Remove {tag}</span>
				</button>
			</span>
		{/each}
		{#if !full}
			<input
				{id}
				name="tags_text"
				type="text"
				bind:this={input}
				bind:value={text}
				onkeydown={keydown}
				placeholder={tags.length ? '' : 'Pick or type a tag'}
				autocomplete="off"
				aria-invalid={invalid ? 'true' : undefined}
				aria-describedby={describedby}
			/>
		{/if}
	</div>
	{#if !full && offered.length}
		<ul class="tag-suggestions" aria-label="Suggested tags">
			{#each offered as tag (tag)}
				<li><button type="button" onclick={() => add(tag)}>#{tag}</button></li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.tag-box {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
		min-height: 2.9rem;
		padding: 0.4rem 0.5rem;
		border: 2px solid var(--ink);
		border-radius: 0.5rem;
		background: #fff;
		cursor: text;
	}
	.tag-box:focus-within {
		outline: 3px solid var(--sky-blue);
		outline-offset: 1px;
	}
	.tag-box.is-invalid {
		border-color: var(--magenta);
	}
	.tag {
		display: inline-flex;
		align-items: center;
		gap: 0.1rem;
		padding: 0 0 0 0.6rem;
		border-radius: 999px;
		background: var(--blue);
		color: #fff;
		font-weight: 700;
	}
	.tag button {
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		cursor: pointer;
	}
	/* type and class beat the general .platform-field input rule, which would add a second border */
	.tag-box input[type='text'] {
		flex: 1;
		width: auto;
		min-width: 8rem;
		padding: 0.3rem 0.25rem;
		border: 0;
		border-radius: 0;
		font: inherit;
	}
	.tag-box input[type='text']:focus-visible {
		outline: none;
	}
	.tag-suggestions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin: 0.6rem 0 0;
		padding: 0;
		list-style: none;
	}
	.tag-suggestions button {
		padding: 0.35rem 0.8rem;
		border: 2px solid var(--blue);
		border-radius: 999px;
		background: #fff;
		color: var(--blue);
		font: inherit;
		font-size: 0.9375rem;
		font-weight: 700;
		cursor: pointer;
		transition: background-color 150ms;
	}
	.tag-suggestions button:hover {
		background: var(--light-blue);
	}
</style>
