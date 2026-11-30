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

<section id="what-is-an-explorable" class="below-section what" aria-labelledby="what-heading" style:--h="1250">
	<div class="below-dashes what-dashes-top" style:--y="-9" style:--color="var(--green)"></div>
	<div class="below-frame">
		<h2
			id="what-heading"
			class="at below-heading below-heading--outlined what-heading"
			style:--x="801"
			style:--y="-47"
			style:--width="921"
		>
			What's an <span>explorable?</span>
		</h2>
		<p class="at below-box below-copy what-definition" style:--x="309" style:--y="107" style:--width="1303">
			An <strong>explorable explanation</strong> is something that explains an idea through play.
		</p>
		<div class="at browser what-imagine" style:--x="225" style:--y="271" style:--width="1471">
			<BrowserBar url="your-name.com/how-far-does-a-high-five-go" />
			<p class="what-imagine-intro below-copy">Imagine this...</p>
			<FriendsCounter />
		</div>
		<p class="at below-box below-copy what-short" style:--x="1033" style:--y="992" style:--width="663">
			That's an explorable explanation.<br />
			(You can say "<strong>explorable</strong>" for short.)
		</p>
	</div>
	{@html inlineSvg(trailLeft, 'edge edge--left below-trail what-trail--left')}
	{@html inlineSvg(trailRight, 'edge edge--right below-trail what-trail--right')}
	<Leaves side="left" class="edge edge--left what-leaves--left" />
	<Leaves side="right" class="edge edge--right what-leaves--right" />
	<div class="below-dashes below-dashes--bottom what-dashes-bottom" style:--y="1236" style:--color="var(--blue)"></div>
</section>
