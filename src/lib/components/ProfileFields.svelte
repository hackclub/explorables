<script lang="ts">
	import type { Snippet } from 'svelte';
	import TextField from './TextField.svelte';
	import { ADDRESS_FIELDS, type AddressField, type Errors, MAX_LENGTH } from '#lib/signup-form.ts';

	// Fields shared by the signup form (/signup) and the edit form (/status): the project link and the optional sticker
	// address. The signup form adds the email before the project link and the age box after it.
	type Props = {
		values: { project_link: string } & Partial<Record<AddressField, string | null>>;
		errors: Errors;
		beforeProject?: Snippet;
		afterProject?: Snippet;
	};
	let { values, errors, beforeProject, afterProject }: Props = $props();

	const ADDRESS: Record<AddressField, [label: string, autocomplete: HTMLInputElement['autocomplete']]> = {
		address_line1: ['Address', 'address-line1'],
		address_line2: ['Address line 2', 'address-line2'],
		city: ['City', 'address-level2'],
		state: ['State / region', 'address-level1'],
		postal_code: ['ZIP / postal code', 'postal-code'],
		country: ['Country', 'country-name']
	};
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
			label={ADDRESS[field][0]}
			value={values[field]}
			error={errors[field]}
			autocomplete={ADDRESS[field][1]}
			maxlength={MAX_LENGTH[field]}
		/>
	{/each}
</details>
