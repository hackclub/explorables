<script lang="ts">
	// "More questions?": the questions everyone asks, on magenta (from the design's long frame: its top, y 11305, is
	// this section's 0; the heading sits across it). Each is a box that opens to its answer (a plain <details>, so it
	// works without JavaScript, from the keyboard, and with find-in-page), its number beside it. The answers are the
	// program's own (the partner brief's FAQ).
	import './below.css';
	import './faq.css';

	const QUESTIONS: { question: string; answer: string[] }[] = [
		{
			question: 'Who is eligible?',
			answer: [
				'The Hack Club Explorables Challenge is open to anyone aged 13&ndash;18! To qualify for the in-person hackathon in San Francisco, you must live within the United States.'
			]
		},
		{
			question: 'How much does it cost to participate?',
			answer: [
				'100% free*: all the prizes and rewards are completely free for all teenagers aged 13&ndash;18.',
				'*If you live outside the United States, you may have to pay a customs fee to your country&rsquo;s customs authority for any packages you receive from <a href="https://hackclub.com" target="_blank" rel="noopener">Hack Club</a>.'
			]
		},
		{
			question: 'What kind of explorables can I make?',
			answer: [
				'You can make explorables about any topic that interests you. What&rsquo;s a question that you keep thinking about in the communities you&rsquo;re in?',
				'You can use any web framework to make your explorable, as long as it can be shipped to the web for everyone to experience.',
				'AI-generated assets such as images are not allowed in your explorable, but you may use AI-assisted programming.'
			]
		},
		{
			question: 'What makes a good explorable?',
			answer: [
				'<a href="https://blog.ncase.me/explorable-explanations/" target="_blank" rel="noopener">An explorable for explorables!</a>'
			]
		},
		{
			question: 'How many explorables can I build?',
			answer: [
				'There&rsquo;s no limit. Make and submit as many as you want, and earn more prizes for each one you finish!'
			]
		}
	];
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
		We&rsquo;ll try and respond to everything within two days.
	</p>
	<div class="below-dashes below-dashes--bottom faq-dashes-bottom" style:--color="#fff"></div>
</section>
