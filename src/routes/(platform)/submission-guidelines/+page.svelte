<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import PageHero from '#lib/platform/PageHero.svelte';

	const FIELDS = [
		['Title', ['The name of your explorable.']],
		['Play link', ['The link to your explorable. It has to be public.', 'Most people use GitHub Pages.']],
		['Source link', ['A public repo with your code, usually on GitHub. It needs a README, commit as you go.']],
		['Description', ['A sentence or two describing your explorable.']],
		['Thumbnail', ['A screenshot of your explorable.']]
	] as const;
</script>

<Head title="Submission guidelines" />

<PageHero title="Submission guidelines" color="var(--green)">
	<p>What your explorable needs before you ship it.</p>
</PageHero>

<div class="page-width guidelines">
	<section aria-labelledby="explorable">
		<h2 id="explorable">Your explorable</h2>
		<p>Your explorable should be accessible on a website with no setup required.</p>
		<p>It should have about 10 minutes of engaging content per team member, so 20 for a team of 2.</p>
	</section>
	<table class="guidelines-fields">
		<thead>
			<tr><th scope="col">Field</th><th scope="col">What it needs</th></tr>
		</thead>
		<tbody>
			{#each FIELDS as [field, lines] (field)}
				<tr>
					<th scope="row">{field}</th>
					<td>
						{#each lines as line, i (i)}<p>{line}</p>{/each}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.guidelines {
		display: grid;
		gap: 2.5rem;
		padding: 3rem 0 4rem;
		font-size: 1.125rem;
		line-height: 1.5;
	}
	.guidelines > * {
		max-width: 44rem;
	}
	section {
		display: grid;
		gap: 0.75rem;
	}
	h2 {
		margin: 0;
		font-size: clamp(1.5rem, 2.5vw, 2rem);
		line-height: 1.1;
	}
	p {
		margin: 0;
	}
	/* separate borders, so the rounded frame matches the FAQ boxes */
	.guidelines-fields {
		width: 100%;
		border: 2px solid var(--ink);
		border-radius: var(--radius);
		border-collapse: separate;
		border-spacing: 0;
		overflow: hidden;
	}
	.guidelines-fields th,
	.guidelines-fields td {
		padding: 0.9rem 1.25rem;
		border: 0;
		text-align: left;
		vertical-align: top;
	}
	.guidelines-fields thead th {
		background: var(--light-blue);
	}
	.guidelines-fields tbody :is(th, td) {
		border-top: 2px solid var(--light-blue);
	}
	/* as narrow as the longest field name */
	.guidelines-fields tbody th {
		width: 1%;
		white-space: nowrap;
	}
	.guidelines-fields td p + p {
		margin-top: 0.25rem;
	}
	@media (max-width: 40rem) {
		.guidelines-fields th,
		.guidelines-fields td {
			padding: 0.75rem 0.875rem;
		}
	}
</style>
