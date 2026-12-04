<script lang="ts">
	import type { Snippet } from 'svelte';
	import TextField from './TextField.svelte';
	import { ADDRESS_FIELDS, ADDRESS_LABELS, type AddressField, type Errors, MAX_LENGTH } from '#lib/signup-form.ts';

	type Props = {
		values: { project_link: string } & Partial<Record<AddressField, string | null>>;
		errors: Errors;
		beforeProject?: Snippet;
		afterProject?: Snippet;
	};
	let { values, errors, beforeProject, afterProject }: Props = $props();

	const addressOpen = $derived(ADDRESS_FIELDS.some((field) => values[field] || errors[field]));
</script>

{@render beforeProject?.()}

<TextField
	field="project_link"
	label="AI Makerspace project link"
	value={values.project_link}
	error={errors.project_link}
	inputmode="url"
	autocomplete="off"
	maxlength={MAX_LENGTH.project_link}
	placeholder="https://studio.code.org/projects/weblab2/..."
	required
>
	{#snippet hint()}Use the <strong>Share</strong> button in AI Makerspace.{/snippet}
</TextField>

{@render afterProject?.()}

<details open={addressOpen}>
	<summary>Stickers (optional)</summary>
	{#each ADDRESS_FIELDS as field (field)}
		<TextField
			{field}
			label={ADDRESS_LABELS[field][0]}
			value={values[field]}
			error={errors[field]}
			autocomplete={ADDRESS_LABELS[field][1]}
			maxlength={MAX_LENGTH[field]}
		/>
	{/each}
</details>
