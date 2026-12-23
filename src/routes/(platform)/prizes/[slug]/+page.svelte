<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import AddressBox from '#lib/platform/AddressBox.svelte';
	import FormPage from '#lib/platform/FormPage.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const prize = $derived(data.prize);
	const left = $derived(data.tokens.left);
	const cost = $derived(data.cost);
	const affordable = $derived(cost <= left);
	const tokens = (n: number) => `${n} token${n === 1 ? '' : 's'}`;
	// what they picked, kept when the form comes back with a problem
	let size = $derived(form?.size ?? '');
	let unit: 'in' | 'cm' = $state('in');
	const measure = (inches: number) => (unit === 'in' ? inches.toFixed(2) : (inches * 2.54).toFixed(1));
	const shipping = $derived(form?.shipping ?? data.shipping);
	const errors = $derived(form?.errors ?? {});
</script>

<Head title={prize.name} />

<FormPage labelledby="claim-heading">
	<div class="claim-prize">
		{#if prize.image}<enhanced:img class="claim-photo" src={prize.image} alt="" sizes="10rem" />
		{:else}<span class="claim-photo claim-glyph" aria-hidden="true">{prize.glyph}</span>{/if}
		<div>
			<h1 id="claim-heading">{prize.name}</h1>
			{#if prize.description}<p>{prize.description}</p>{/if}
			{#if cost}<p class="claim-cost">Costs {tokens(cost)}. You have {left}.</p>
			{:else}<p class="claim-cost">Free for you, since you shipped before the deadline!</p>{/if}
		</div>
	</div>
	{#if form?.problem}<p class="claim-problem" role="alert">{form.problem}</p>{/if}
	<form method="post" class="claim-fields">
		{#if prize.sizes}
			<fieldset class="claim-size">
				<legend>Size</legend>
				<div class="claim-sizes">
					{#each prize.sizes as option (option)}
						<label>
							<input type="radio" name="size" value={option} bind:group={size} required />
							<span>{option}</span>
						</label>
					{/each}
				</div>
				{#if form?.sizeError}<p class="claim-problem" role="alert">{form.sizeError}</p>{/if}
				{#if prize.sizeChart}
					<details class="size-chart">
						<summary>Size chart</summary>
						<div class="size-units" role="group" aria-label="Units">
							<button type="button" aria-pressed={unit === 'in'} onclick={() => (unit = 'in')}>Inches</button>
							<button type="button" aria-pressed={unit === 'cm'} onclick={() => (unit = 'cm')}>Centimeters</button>
						</div>
						<table>
							<thead>
								<tr>
									<th scope="col">Size</th>
									{#each prize.sizeChart.columns as column (column)}<th scope="col">{column}</th>{/each}
								</tr>
							</thead>
							<tbody>
								{#each Object.entries(prize.sizeChart.inches) as [name, values] (name)}
									<tr class={{ 'is-picked': name === size }}>
										<th scope="row">{name}</th>
										{#each values as value, i (i)}<td>{measure(value)}</td>{/each}
									</tr>
								{/each}
							</tbody>
						</table>
						<p class="size-note">Actual measurements may vary by 1–3 cm (0.4–1.2 in).</p>
					</details>
				{/if}
			</fieldset>
		{/if}
		<AddressBox legend="Ship it to" values={shipping} {errors} required />
		<div class="platform-actions">
			<button class="platform-button" disabled={!affordable}>
				{cost ? `Claim for ${tokens(cost)}` : 'Claim it free'}
			</button>
			<a href="/prizes">Back to prizes</a>
		</div>
	</form>
</FormPage>

<style>
	.claim-prize {
		display: flex;
		align-items: center;
		gap: 1.5rem;
		margin-bottom: 1.5rem;
	}
	.claim-photo {
		flex: none;
		width: 10rem;
		height: 10rem;
		border-radius: var(--radius);
		background: var(--light-blue);
		object-fit: contain;
	}
	.claim-glyph {
		display: grid;
		place-items: center;
		color: var(--blue);
		font-family: var(--font-heading);
		font-size: 2.5rem;
	}
	.claim-prize p {
		margin: 0.5rem 0 0;
	}
	.claim-cost {
		font-weight: 700;
	}
	.claim-problem {
		color: var(--magenta);
		font-weight: 700;
	}
	.claim-size {
		margin: 0 0 1.5rem;
		padding: 0;
		border: 0;
	}
	.claim-size legend {
		font-weight: 700;
	}
	.claim-sizes {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}
	.claim-sizes input {
		position: absolute;
		opacity: 0;
	}
	.claim-sizes span {
		display: inline-grid;
		place-items: center;
		min-width: 3rem;
		min-height: 2.5rem;
		padding: 0 0.75rem;
		border: 2px solid var(--ink);
		border-radius: 0.5rem;
		font-weight: 700;
		cursor: pointer;
	}
	.claim-sizes input:checked + span {
		border-color: var(--magenta);
		background: var(--magenta);
		color: #fff;
	}
	.claim-sizes input:focus-visible + span {
		outline: 3px solid var(--blue);
		outline-offset: 2px;
	}
	.size-chart {
		margin-top: 1rem;
	}
	.size-chart summary {
		font-weight: 700;
		cursor: pointer;
	}
	.size-units {
		display: flex;
		gap: 0.5rem;
		margin: 0.75rem 0 0.5rem;
	}
	.size-units button {
		padding: 0.25rem 0.75rem;
		border: 2px solid var(--ink);
		border-radius: 999px;
		background: #fff;
		color: var(--ink);
		font: inherit;
		font-size: 0.875rem;
		font-weight: 700;
		cursor: pointer;
	}
	.size-units button[aria-pressed='true'] {
		border-color: var(--magenta);
		background: var(--magenta);
		color: #fff;
	}
	.size-chart table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.9375rem;
		font-variant-numeric: tabular-nums;
	}
	.size-chart th,
	.size-chart td {
		padding: 0.4rem 0.5rem;
		border-bottom: 1px solid rgb(0 0 0 / 15%);
		text-align: center;
	}
	.size-chart tr.is-picked {
		background: rgb(225 25 112 / 12%);
	}
	.size-note {
		margin: 0.5rem 0 0;
		font-size: 0.875rem;
	}
	.claim-fields .platform-button:disabled {
		opacity: 0.5;
		cursor: default;
	}
	@media (width < 40rem) {
		.claim-prize {
			flex-direction: column;
			align-items: flex-start;
		}
	}
</style>
