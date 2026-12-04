<script lang="ts">
	import ErrorSummary from '#lib/components/ErrorSummary.svelte';
	import Head from '#lib/components/Head.svelte';
	import AddressBox from '#lib/platform/AddressBox.svelte';
	import FormPage from '#lib/platform/FormPage.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const prize = $derived(data.prize);
	const left = $derived(data.tokens.left);
	const affordable = $derived(prize.tokens <= left);
	const tokens = (n: number) => `${n} token${n === 1 ? '' : 's'}`;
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
			<p class="claim-cost">Costs {tokens(prize.tokens)}. You have {left}.</p>
		</div>
	</div>
	{#if form?.problem}<p class="claim-problem" role="alert">{form.problem}</p>{/if}
	<form method="post" class="claim-fields">
		<ErrorSummary {errors} />
		<AddressBox legend="Ship it to" values={shipping} {errors} required />
		<div class="actions">
			<button class="button" disabled={!affordable}>Claim for {tokens(prize.tokens)}</button>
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
	.claim-fields .button:disabled {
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
