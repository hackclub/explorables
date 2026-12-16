<script lang="ts">
	import './below.css';
	import './what.css';
	import trailLeft from '#lib/assets/images/below/trail-what-left.svg?raw';
	import trailRight from '#lib/assets/images/below/trail-what-right.svg?raw';
	import { inlineSvg } from '#lib/inline-svg.ts';
	import BrowserBar from './BrowserBar.svelte';
	import FriendsCounter from './FriendsCounter.svelte';
	import Leaves from './Leaves.svelte';
</script>

<section id="what-is-an-explorable" class="below-section below-what" aria-labelledby="what-heading" style:--h="1250">
	<div class="below-dashes below-what-dashes-top" style:--y="-9" style:--color="var(--green)"></div>
	<div class="below-frame">
		<h2
			id="what-heading"
			class="at below-heading below-heading--outlined below-what-heading"
			style:--x="801"
			style:--y="-47"
			style:--width="921"
		>
			What's an <span>explorable?</span>
		</h2>
		<p class="at below-box below-copy below-what-definition" style:--x="309" style:--y="107" style:--width="1303">
			An <strong>explorable explanation</strong> is something that explains an idea through play.
		</p>
		<div class="at below-browser below-what-imagine" style:--x="225" style:--y="271" style:--width="1471">
			<BrowserBar url="your-name.com/how-far-does-a-high-five-go" />
			<p class="below-what-imagine-intro below-copy">Imagine this...</p>
			<FriendsCounter />
		</div>
		<p class="at below-box below-copy below-what-short" style:--x="1033" style:--y="992" style:--width="663">
			That's an explorable explanation.<br />
			(You can say "<strong>explorable</strong>" for short.)
		</p>
	</div>
	{@html inlineSvg(trailLeft, 'below-edge below-edge--left below-trail below-what-trail--left')}
	{@html inlineSvg(trailRight, 'below-edge below-edge--right below-trail below-what-trail--right')}
	<Leaves side="left" class="below-edge below-edge--left below-what-leaves--left" />
	<Leaves side="right" class="below-edge below-edge--right below-what-leaves--right" />
	<div
		class="below-dashes below-dashes--bottom below-what-dashes-bottom"
		style:--y="1236"
		style:--color="var(--blue)"
	></div>
</section>
