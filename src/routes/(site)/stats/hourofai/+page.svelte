<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const { total, referred, withProject, days } = $derived(data.stats);
	const max = $derived(Math.max(1, ...days.map((d) => d.signups)));
	// at most 5 steps of 1, 2 or 5 times a power of ten
	const step = $derived.by(() => {
		const power = 10 ** Math.max(0, Math.floor(Math.log10(max / 5)));
		return [1, 2, 5, 10].map((n) => n * power).find((s) => max / s <= 5) ?? 10 * power;
	});
	const top = $derived(Math.ceil(max / step) * step);
	const ticks = $derived(Array.from({ length: top / step + 1 }, (_, i) => i * step));
	const labelEvery = $derived(Math.ceil(days.length / 5));

	const dateLabel = (day: string) =>
		new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
</script>

<Head title="CodeAI signups" />
<h1>Signups from CodeAI</h1>

<dl class="numbers">
	<div class="hero">
		<dt>Signed up through CodeAI</dt>
		<dd>{referred}/5,000</dd>
	</div>
	<div>
		<dt>Of those, submitted a project</dt>
		<dd>{withProject}</dd>
	</div>
	<div>
		<dt>All signups</dt>
		<dd>{total}</dd>
	</div>
</dl>

<h2>CodeAI signups per day</h2>
{#if days.length === 0}
	<p>None yet.</p>
{:else}
	<div class="chart" role="img" aria-label="Bar chart of CodeAI signups per day">
		<div class="ticks">
			{#each ticks as tick (tick)}<span style:--at={tick / top}>{tick}</span>{/each}
		</div>
		<div class="bars" style:--days={days.length}>
			{#each days as { day, signups }, i (day)}
				<div class="day">
					<div class="bar" style:--share={signups / top}>
						<span class="tip">{dateLabel(day)}: {signups} {signups === 1 ? 'signup' : 'signups'}</span>
					</div>
					{#if i % labelEvery === 0}<span class="date">{dateLabel(day)}</span>{/if}
				</div>
			{/each}
		</div>
	</div>

	<details>
		<summary>Table</summary>
		<div class="table-scroll">
			<table>
				<thead><tr><th>Day</th><th>Signups</th></tr></thead>
				<tbody>
					{#each days as { day, signups } (day)}
						<tr><td>{dateLabel(day)}</td><td>{signups}</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
	</details>
{/if}

<p class="note">Days are in Eastern time.</p>

<style>
	.numbers {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
		margin: 0 0 2rem;
	}
	.numbers div {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		padding: 1rem;
		border: 2px solid var(--light-blue);
		border-radius: 0.625rem;
	}
	.numbers .hero {
		grid-column: 1 / -1;
		border-color: var(--blue);
	}
	.numbers dt {
		font-weight: 600;
	}
	.numbers dd {
		margin: 0;
		font-family: var(--font-heading);
		font-size: 2rem;
		line-height: 1.2;
		font-variant-numeric: tabular-nums;
	}
	.numbers .hero dd {
		font-size: 4rem;
		color: var(--navy);
	}

	.chart {
		position: relative;
		display: grid;
		grid-template-columns: 2.5rem 1fr;
		grid-template-rows: 12rem auto;
		column-gap: 0.5rem;
		padding-top: 1.5rem;
		font-size: 0.875rem;
		font-variant-numeric: tabular-nums;
	}
	.ticks {
		position: relative;
		grid-column: 1 / -1;
		grid-row: 1;
	}
	.ticks span {
		position: absolute;
		inset-inline: 0;
		bottom: calc(var(--at) * 100%);
		display: grid;
		grid-template-columns: 2.5rem 1fr;
		column-gap: 0.5rem;
		align-items: center;
		text-align: right;
		line-height: 1;
		color: rgb(0 0 0 / 60%);
		translate: 0 50%;
	}
	.ticks span::after {
		content: '';
		height: 1px;
		background: #c4dcef;
	}
	.ticks span:first-child::after {
		background: var(--ink);
	}
	.bars {
		position: relative;
		grid-column: 2;
		grid-row: 1 / 3;
		display: grid;
		grid-template-columns: repeat(var(--days), minmax(0, 1fr));
		grid-template-rows: 12rem auto;
		column-gap: 2px;
	}
	.day {
		display: grid;
		grid-row: 1 / 3;
		grid-template-rows: subgrid;
		justify-items: center;
		min-width: 0;
	}
	.bar {
		position: relative;
		align-self: end;
		width: min(100%, 3rem);
		height: calc(var(--share) * 100%);
		min-height: 2px;
		border-radius: 4px 4px 0 0;
		background: var(--blue);
	}
	.date {
		padding-top: 0.25rem;
		white-space: nowrap;
		color: rgb(0 0 0 / 60%);
	}
	.tip {
		position: absolute;
		bottom: calc(100% + 0.25rem);
		left: 50%;
		z-index: 1;
		padding: 0.25rem 0.5rem;
		border-radius: 0.375rem;
		background: var(--ink);
		color: #fff;
		white-space: nowrap;
		translate: -50%;
		opacity: 0;
		pointer-events: none;
	}
	.day:hover .tip {
		opacity: 1;
	}
	.day:hover .bar {
		background: var(--navy);
	}

	details {
		margin-top: 1.5rem;
	}
	.note {
		margin-top: 2rem;
		font-size: 0.9375rem;
		color: rgb(0 0 0 / 60%);
	}
</style>
