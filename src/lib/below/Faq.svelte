<script lang="ts">
	import './below.css';
	import './faq.css';
	import { QUESTIONS } from '#lib/faq.ts';
</script>

<section id="faq" class="below-section faq" aria-labelledby="faq-heading">
	<div class="below-dashes" style:--y="-17" style:--color="var(--magenta)"></div>
	<h2 id="faq-heading" class="below-heading below-heading--outlined faq-heading">More questions?</h2>
	<ol class="faq-list">
		{#each QUESTIONS as item, i (item.question)}
			<li>
				<span class="faq-number" aria-hidden="true">{i + 1}</span>
				<details class="faq-item">
					<summary>{item.question}</summary>
					<div class="faq-answer below-copy">
						{#each item.answer as paragraph, j (j)}
							<p>{@html paragraph}</p>
						{/each}
					</div>
				</details>
			</li>
		{/each}
	</ol>
	<p class="below-copy faq-email">
		<strong>
			More questions? Email us at <a href="mailto:explorables@hackclub.com">explorables@hackclub.com</a>!
		</strong><br />
		We'll try to respond to everything within two days.
	</p>
	<div class="below-dashes below-dashes--bottom faq-dashes-bottom" style:--color="#fff"></div>
</section>
