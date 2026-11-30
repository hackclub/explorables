<script lang="ts">
	// "Some examples...": the blue section, five explorables people have made, each linking to it (from the design's
	// long frame: its top, y 2493, is this section's 0). The heading sits across its top edge.
	import './below.css';
	import './examples.css';
	import ballot from '#lib/assets/images/below/example-ballot.webp';
	import berlin from '#lib/assets/images/below/example-berlin.webp';
	import polygons from '#lib/assets/images/below/example-polygons.webp';
	import puzzle from '#lib/assets/images/below/example-puzzle.webp';
	import taxicab from '#lib/assets/images/below/example-taxicab.webp';
	import BrowserBar from './BrowserBar.svelte';

	const EXAMPLES = [
		{
			title: 'Parable of the Polygons',
			by: 'by Vi Hart & Nicky Case',
			href: 'https://ncase.me/polygons/',
			image: polygons
		},
		{ title: 'To Build a Better Ballot', by: 'by Nicky Case', href: 'https://ncase.me/ballot/', image: ballot },
		{ title: 'The Taxicab Problem', by: 'by Gal Green', href: 'http://galgreen.com/TaxiCabProblem/', image: taxicab },
		{
			title: 'How to Make a Good Puzzle',
			by: 'by Tom Hermans',
			href: 'https://auroriax.com/puzzle-explorable/',
			image: puzzle
		},
		{
			title: 'Berlin 8:00 a.m.',
			by: 'by Dirk Brockmann',
			href: 'https://www.complexity-explorables.org/explorables/berlin-8-am/',
			image: berlin
		}
	];
</script>

<section id="examples" class="below-section examples" aria-labelledby="examples-heading" style:--h="834">
	<div class="below-frame">
		<h2
			id="examples-heading"
			class="at below-heading below-heading--outlined examples-heading"
			style:--x="210"
			style:--y="-64"
			style:--width="921"
		>
			Some examples...
		</h2>
		<p class="at below-copy examples-intro" style:--x="414" style:--y="109" style:--width="1092">
			Your explorable can be about anything you&rsquo;re passionate about: trains in your local city, music theory, how
			LED lights work.
		</p>
		<ul class="at examples-list" style:--x="59" style:--y="281" style:--width="1801">
			{#each EXAMPLES as example (example.href)}
				<li>
					<a href={example.href} target="_blank" rel="noopener" class="examples-card">
						<span class="browser browser--small examples-window">
							<BrowserBar url={new URL(example.href).host.replace(/^www\./, '')} />
							<img src={example.image} alt="" width="682" height="426" loading="lazy" />
						</span>
						<span class="below-small examples-caption"><strong>{example.title}</strong><span>{example.by}</span></span>
					</a>
				</li>
			{/each}
		</ul>
		<p class="at below-copy examples-more" style:--x="414" style:--y="668" style:--width="1092">
			You can find more examples from <a href="https://explorabl.es" target="_blank" rel="noopener">explorabl.es</a>,
			where there are over a hundred playful explanations made by creators on the internet!
		</p>
	</div>
	<div class="below-dashes below-dashes--bottom examples-dashes-bottom" style:--y="817" style:--color="#fff"></div>
</section>
