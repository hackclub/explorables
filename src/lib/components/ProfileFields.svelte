<script lang="ts">
	import type { Snippet } from 'svelte';
	import TextField from './TextField.svelte';
	import { ADDRESS_FIELDS, type AddressField, type Errors, MAX_LENGTH } from '#lib/signup-form.ts';

	// Fields shared by the signup form (/signup) and the edit form (/status): first name, project link, and the optional
	// sticker address. The signup form adds email after the name and the age box after the project link.
	type Props = {
		values: { first_name: string | null; project_link: string } & Partial<Record<AddressField, string | null>>;
		errors: Errors;
		afterName?: Snippet;
		afterProject?: Snippet;
	};
	let { values, errors, afterName, afterProject }: Props = $props();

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

<TextField
	field="first_name"
	label="First name"
	value={values.first_name}
	error={errors.first_name}
	autocomplete="given-name"
	maxlength={MAX_LENGTH.first_name}
	required
/>

{@render afterName?.()}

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
