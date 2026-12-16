<script lang="ts">
	import ArrowIcon from '#lib/components/ArrowIcon.svelte';
	import Head from '#lib/components/Head.svelte';
	import { QUESTIONS } from '#lib/faq.ts';
	import PageHero from '#lib/platform/PageHero.svelte';
	import { Program } from '#lib/program.ts';

	const DOCS = [
		{ title: 'Build your first explorable', href: '/tutorial' },
		{ title: 'Submission guidelines', href: '/submission-guidelines' },
		{ title: 'About the Explorables Challenge', href: '/about' },
		{ title: 'Educator Guide', href: Program.EDUCATOR_GUIDE }
	];
</script>

<Head title="Resources" />

<PageHero title="Resources" color="var(--green)">
	<p>Everything you need to know about the Explorables Challenge!</p>
</PageHero>

<div class="platform-page-width resources">
	<section aria-labelledby="docs-heading">
		<h2 id="docs-heading" class="platform-row-title">Docs</h2>
		<ul class="docs">
			{#each DOCS as doc (doc.href)}<li><a href={doc.href}>{doc.title} <ArrowIcon /></a></li>{/each}
		</ul>
	</section>
	<section aria-labelledby="questions-heading">
		<h2 id="questions-heading" class="platform-row-title">Questions</h2>
		<ul class="questions">
			{#each QUESTIONS as item (item.question)}
				<li>
					<details>
						<summary>{item.question}</summary>
						<div class="answer">
							{#each item.answer as paragraph, j (j)}<p>{@html paragraph}</p>{/each}
						</div>
					</details>
				</li>
			{/each}
		</ul>
	</section>
</div>

<style>
	.resources {
		display: grid;
		gap: 3rem;
		padding: 3rem 0 4rem;
	}
	.docs {
		display: grid;
		gap: 1rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.docs a {
		color: var(--blue);
		font-size: clamp(1.125rem, 1.7vw, 1.5rem);
		font-weight: 700;
	}
	.questions {
		display: grid;
		gap: 0.75rem;
		margin: 0;
		padding: 0;
		list-style: none;
		interpolate-size: allow-keywords;
	}
	.questions details {
		border: 2px solid var(--ink);
		border-radius: var(--radius);
	}
	.questions summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.9rem 1.25rem;
		font-size: clamp(1.0625rem, 1.5vw, 1.25rem);
		font-weight: 700;
		list-style: none;
		cursor: pointer;
	}
	.questions summary::-webkit-details-marker {
		display: none;
	}
	.questions summary::after {
		content: '';
		flex: none;
		width: 0.9rem;
		height: 0.9rem;
		border-right: 3px solid currentColor;
		border-bottom: 3px solid currentColor;
		border-radius: 2px;
		rotate: 45deg;
		translate: 0 -0.2rem;
		transition:
			rotate var(--spring-duration) var(--spring),
			translate var(--spring-duration) var(--spring);
	}
	.questions details[open] summary::after {
		rotate: 225deg;
		translate: 0 0.2rem;
	}
	.questions details::details-content {
		block-size: 0;
		overflow: clip;
		transition:
			block-size 300ms cubic-bezier(0.2, 0.8, 0.2, 1),
			content-visibility 300ms allow-discrete;
	}
	.questions details[open]::details-content {
		block-size: auto;
	}
	.answer {
		padding: 0 1.25rem 1rem;
	}
	.answer p {
		margin: 0;
		font-size: 1.125rem;
		line-height: 1.4;
	}
	.answer p + p {
		margin-top: 1rem;
	}
	.questions :global(a) {
		color: var(--blue);
	}
	@media (prefers-reduced-motion: reduce) {
		.questions summary::after,
		.questions details::details-content {
			transition: none;
		}
	}
</style>
