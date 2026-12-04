<script lang="ts">
	import { type AddressSuggestion, lookupAddress } from '#lib/address-lookup.ts';
	import {
		SHIPPING_FIELDS,
		SHIPPING_LABELS,
		SHIPPING_MAX,
		type Shipping,
		type ShippingErrors
	} from '#lib/signup-form.ts';

	let {
		values,
		errors = {},
		legend,
		required = false
	}: { values: Shipping; errors?: ShippingErrors; legend: string; required?: boolean } = $props();

	const LABELS = { ...SHIPPING_LABELS, address_line2: ['Apartment, suite, etc. (optional)', 'address-line2'] } as const;
	const problems = $derived(SHIPPING_FIELDS.filter((field) => errors[field]));

	let fields = $derived({ ...values });
	let suggestions: AddressSuggestion[] = $state([]);
	let active = $state(-1);
	let open = $state(false);
	let loading = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	let pending: AbortController | undefined;

	function typed(field: (typeof SHIPPING_FIELDS)[number], value: string) {
		fields = { ...fields, [field]: value };
		if (field !== 'address_line1') return;
		clearTimeout(timer);
		pending?.abort();
		if (value.trim().length < 4) {
			open = loading = false;
			return;
		}
		loading = true;
		timer = setTimeout(async () => {
			const controller = (pending = new AbortController());
			const found = await lookupAddress(value, controller.signal);
			if (controller.signal.aborted) return;
			suggestions = found;
			active = -1;
			open = found.length > 0;
			loading = false;
		}, 250);
	}
	function choose(suggestion: AddressSuggestion) {
		fields = { ...fields, ...suggestion.fields };
		open = false;
	}
	function keydown(event: KeyboardEvent) {
		if (!open) return;
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			const step = event.key === 'ArrowDown' ? 1 : -1;
			active = (active + step + suggestions.length) % suggestions.length;
		} else if (event.key === 'Enter' && active >= 0) {
			event.preventDefault();
			choose(suggestions[active]);
		} else if (event.key === 'Escape') open = false;
	}
</script>

<fieldset class="address">
	<legend>{legend}</legend>
	<div class="address-box">
		{#each SHIPPING_FIELDS as field (field)}
			<div class={['address-cell', `address-cell--${field}`, { 'is-invalid': errors[field] }]}>
				<label for="shipping_{field}">{LABELS[field][0]}</label>
				{#if field === 'address_line1'}
					<input
						id="shipping_{field}"
						name={field}
						type="text"
						value={fields[field] ?? ''}
						oninput={(event) => typed(field, event.currentTarget.value)}
						onkeydown={keydown}
						onblur={() => (open = false)}
						autocomplete={LABELS[field][1]}
						maxlength={SHIPPING_MAX[field]}
						{required}
						role="combobox"
						aria-autocomplete="list"
						aria-expanded={open}
						aria-controls="address-suggestions"
						aria-activedescendant={open && active >= 0 ? `address-suggestion-${active}` : undefined}
						aria-invalid={errors[field] ? 'true' : undefined}
						aria-describedby={errors[field] ? `shipping_${field}_error` : undefined}
						aria-busy={loading}
					/>
					{#if loading}<span class="address-spinner" aria-hidden="true"></span>{/if}
					{#if open}
						<ul class="address-suggestions" id="address-suggestions" role="listbox" aria-label="Matching addresses">
							{#each suggestions as suggestion, i (suggestion.label)}
								<li
									id="address-suggestion-{i}"
									role="option"
									aria-selected={i === active}
									onpointerdown={(event) => {
										event.preventDefault();
										choose(suggestion);
									}}
								>
									{suggestion.label}
								</li>
							{/each}
							<li class="address-credit" aria-hidden="true">Addresses &copy; OpenStreetMap</li>
						</ul>
					{/if}
				{:else}
					<input
						id="shipping_{field}"
						name={field}
						type={field === 'phone' ? 'tel' : 'text'}
						value={fields[field] ?? ''}
						oninput={(event) => typed(field, event.currentTarget.value)}
						autocomplete={LABELS[field][1]}
						maxlength={SHIPPING_MAX[field]}
						required={required && field !== 'address_line2'}
						aria-invalid={errors[field] ? 'true' : undefined}
						aria-describedby={errors[field] ? `shipping_${field}_error` : undefined}
					/>
				{/if}
			</div>
		{/each}
	</div>
	{#each problems as field (field)}
		<p class="address-error" id="shipping_{field}_error">{LABELS[field][0]}: {errors[field]}</p>
	{/each}
</fieldset>

<style>
	.address {
		margin: 0 0 1.25rem;
		padding: 0;
		border: 0;
	}
	legend {
		margin-bottom: 0.35rem;
		padding: 0;
		font-weight: 700;
	}
	.address-box {
		display: grid;
		grid-template-columns: 1fr 1fr;
		border: 2px solid var(--ink);
		border-radius: var(--radius);
		background: #fff;
	}
	.address-cell {
		position: relative;
		display: grid;
		padding: 0.3rem 0.7rem 0.2rem;
		cursor: text;
	}
	.address-cell--ship_name {
		border-radius: calc(var(--radius) - 2px) calc(var(--radius) - 2px) 0 0;
	}
	.address-cell--phone {
		border-radius: 0 0 calc(var(--radius) - 2px) calc(var(--radius) - 2px);
	}
	.address-cell + .address-cell {
		border-top: 1.5px solid rgb(0 0 0 / 18%);
	}
	.address-cell--ship_name,
	.address-cell--address_line1,
	.address-cell--address_line2,
	.address-cell--phone {
		grid-column: 1 / -1;
	}
	.address-cell--state,
	.address-cell--country {
		border-left: 1.5px solid rgb(0 0 0 / 18%);
	}
	.address-cell:focus-within {
		background: var(--light-blue);
		box-shadow: inset 0 0 0 2px var(--sky-blue);
	}
	.address-cell.is-invalid {
		background: rgb(225 25 112 / 8%);
	}
	label {
		color: rgb(0 0 0 / 55%);
		font-size: 0.75rem;
		font-weight: 700;
		line-height: 1.2;
		cursor: text;
	}
	input {
		width: 100%;
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		font-size: 1.0625rem;
	}
	input:focus-visible {
		outline: none;
	}
	.address-cell--address_line1 input {
		padding-right: 1.5rem;
	}
	.address-suggestions {
		position: absolute;
		z-index: 10;
		top: calc(100% + 0.35rem);
		right: -2px;
		left: -2px;
		margin: 0;
		padding: 0.3rem 0;
		border: 2px solid var(--ink);
		border-radius: var(--radius);
		background: #fff;
		box-shadow: 6px 6px 0 var(--navy);
		list-style: none;
		cursor: default;
	}
	.address-suggestions [role='option'] {
		padding: 0.5rem 0.7rem;
		cursor: pointer;
	}
	.address-suggestions [role='option']:hover,
	.address-suggestions [aria-selected='true'] {
		background: var(--light-blue);
	}
	.address-credit {
		padding: 0.25rem 0.85rem;
		color: rgb(0 0 0 / 45%);
		font-size: 0.75rem;
		text-align: right;
	}
	.address-spinner {
		position: absolute;
		right: 0.7rem;
		bottom: 0.45rem;
		width: 1rem;
		height: 1rem;
		border: 2px solid var(--light-blue);
		border-top-color: var(--blue);
		border-radius: 50%;
		animation: address-spin 700ms linear infinite;
	}
	@keyframes address-spin {
		to {
			rotate: 1turn;
		}
	}
	.address-error {
		margin: 0.35rem 0 0;
		color: var(--magenta);
		font-weight: 700;
	}
</style>
