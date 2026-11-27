<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import type { Field } from '#lib/signup-form.ts';

	// A labelled form field that shows its own problem: aria-invalid, aria-describedby, and the error (or hint) line
	// under the input. Ids follow signup_<field>, which the error summary links to.
	type Props = {
		field: Field;
		label: string;
		value: string | null | undefined;
		error?: string;
		hint?: Snippet;
	} & Omit<HTMLInputAttributes, 'id' | 'name' | 'value'>;
	let { field, label, value, error, hint, type = 'text', ...attributes }: Props = $props();

	const id = $derived(`signup_${field}`);
	const describedby = $derived(error ? `${id}_error` : hint ? `${id}_hint` : undefined);
</script>

<p>
	<label for={id}>{label}</label>
	<input
		{id}
		name={field}
		{type}
		value={value ?? ''}
		aria-invalid={error ? 'true' : undefined}
		aria-describedby={describedby}
		{...attributes}
	/>
	{#if hint}<span id="{id}_hint">{@render hint()}</span>{/if}
	{#if error}<span id="{id}_error">{error}</span>{/if}
</p>
