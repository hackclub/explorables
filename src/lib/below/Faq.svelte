<script lang="ts">
	import { Program } from '#lib/program.ts';
	import './below.css';
	import './faq.css';
	import { QUESTIONS } from '#lib/faq.ts';
</script>

<section id="faq" class="below-section below-faq" aria-labelledby="faq-heading">
	<div class="below-dashes" style:--y="-17" style:--color="var(--magenta)"></div>
	<h2 id="faq-heading" class="below-heading below-heading--outlined below-faq-heading">More questions?</h2>
	<ol class="below-faq-list">
		{#each QUESTIONS as item, i (item.question)}
			<li>
				<span class="below-faq-number" aria-hidden="true">{i + 1}</span>
				<details class="below-faq-item">
					<summary>{item.question}</summary>
					<div class="below-faq-answer below-copy">
						{#each item.answer as paragraph, j (j)}
							<p>{@html paragraph}</p>
						{/each}
					</div>
				</details>
			</li>
		{/each}
	</ol>
	<p class="below-copy below-faq-email">
		<strong>
			More questions? Email us at <a href="mailto:{Program.CONTACT_EMAIL}">{Program.CONTACT_EMAIL}</a>!
		</strong><br />
		We'll try to respond to everything within two days.
	</p>
	<div class="below-dashes below-dashes--bottom below-faq-dashes-bottom" style:--color="#fff"></div>
</section>
