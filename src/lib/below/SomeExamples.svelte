<script lang="ts">
	import './below.css';
	import './examples.css';
	import BrowserBar from './BrowserBar.svelte';
	import type { Picture } from '@sveltejs/enhanced-img';

	/** project pages by original address, once the platform is open */
	let { pages = {} }: { pages?: Record<string, string> } = $props();

	const PICTURES = import.meta.glob<Picture>('/src/lib/assets/images/below/example-*.png', {
		eager: true,
		import: 'default',
		query: { enhanced: true, w: '96;160;240;360;480;720;960', format: 'avif;webp' }
	});

	const EXAMPLES = [
		{
			title: 'Parable of the Polygons',
			by: 'by Vi Hart & Nicky Case',
			href: 'https://ncase.me/polygons/',
			image: 'polygons'
		},
		{ title: 'To Build a Better Ballot', by: 'by Nicky Case', href: 'https://ncase.me/ballot/', image: 'ballot' },
		{
			title: 'The Taxicab Problem',
			by: 'by Gal Green',
			href: 'https://galgreen.com/TaxiCabProblem/',
			image: 'taxicab'
		},
		{
			title: 'How to Make a Good Puzzle',
			by: 'by Tom Hermans',
			href: 'https://auroriax.com/puzzle-explorable/',
			image: 'puzzle'
		},
		{
			title: 'Berlin 8:00 a.m.',
			by: 'by Dirk Brockmann',
			href: 'https://www.complexity-explorables.org/explorables/berlin-8-am/',
			image: 'berlin'
		}
	];
</script>

<section id="examples" class="below-section below-examples" aria-labelledby="examples-heading" style:--h="834">
	<div class="below-frame">
		<h2
			id="examples-heading"
			class="at below-heading below-heading--outlined below-examples-heading"
			style:--x="210"
			style:--y="-64"
			style:--width="921"
		>
			Some examples...
		</h2>
		<p class="at below-copy below-examples-intro" style:--x="414" style:--y="109" style:--width="1092">
			Your explorable can be about anything you're passionate about: trains in your local city, music theory, or how LED
			lights work.
		</p>
		<ul class="at below-examples-list" style:--x="59" style:--y="281" style:--width="1801">
			{#each EXAMPLES as example (example.href)}
				{@const page = pages[example.href]}
				<li>
					<a
						href={page ? `/projects/${page}` : example.href}
						target={page ? undefined : '_blank'}
						rel={page ? undefined : 'noopener'}
						class="below-examples-card"
					>
						<span class="below-browser below-browser--small below-examples-window">
							<BrowserBar url={new URL(example.href).host.replace(/^www\./, '')} />
							<enhanced:img
								src={PICTURES[`/src/lib/assets/images/below/example-${example.image}.png`]}
								sizes="(min-width: 1120px) calc(335 * min(1px, 100vw / 1920)), min(11rem, (100vw - 3.5rem) / 2)"
								alt=""
								loading="lazy"
							/>
						</span>
						<span class="below-small below-examples-caption">
							<strong>{example.title}</strong><span>{example.by}</span>
						</span>
					</a>
				</li>
			{/each}
		</ul>
		<p class="at below-copy below-examples-more" style:--x="414" style:--y="668" style:--width="1092">
			You can find more examples on <a href="https://explorabl.es" target="_blank" rel="noopener">explorabl.es</a>,
			where there are over a hundred playful explanations made by creators on the internet!
		</p>
	</div>
	<div
		class="below-dashes below-dashes--bottom below-examples-dashes-bottom"
		style:--y="817"
		style:--color="#fff"
	></div>
</section>
