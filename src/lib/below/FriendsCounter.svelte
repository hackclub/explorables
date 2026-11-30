<script lang="ts">
	// "Imagine this...": you high-five N friends, and each of them high-fives N more people, so N + N * N people get a
	// high-five (3 friends: 3 + 9 = 12, as designed). The arrows change N, from 1 up, with no top: the sentences
	// and the crowd of stick figures follow, however big it gets. Placed by WhatIsAnExplorable.svelte's styles (what.css).
	import stickFigure from '#lib/assets/images/below/stick-figure.svg';
	import { popIn, popOut } from '#lib/below/pop.ts';
	import { buttonSound, SOUNDS } from '#lib/sounds.ts';

	const MIN = 1;
	let friends = $state(3);
	const people = $derived(friends + friends * friends);

	// Where everyone stands, in the order they show up: x (center) and y (top) in design pixels in the crowd's 1050-wide
	// row, tilt, and whether they stand in front of the row or behind it. Nobody ever moves when more join.
	// - The design's 12 first, then a pile on the card (up to 160 people, about 12 friends), evenly spread but at random,
	//   in the room between the sentences (at most just touching them), getting thicker.
	// - Then the crowd grows, with no end, as a soft oval from that room: half the newcomers fill in anywhere inside it,
	//   half stand near its edge (a little in or out, so the edge stays ragged). Each one adds a bit of room, a little more
	//   the bigger the crowd, so it escapes the card slowly at first (from about 15 friends) and then faster and faster:
	//   over the rest of the page and everything on it, never past the window's sides or the page's top (each one at
	//   least half showing), and on down the page as long as people keep coming. They take no clicks, and the number and
	//   its arrows stay on top of them (what.css), so it can always go up and down.
	type Spot = { x: number; y: number; tilt: number; layer: 'back' | 'row' | 'front' };
	// The design's row of 12, left to right: how much each one is turned (the drawing itself leans 6.8deg left, so 6.8
	// stands straight) and its drop below the row's top. They join from the middle out, so 2 and 6 people stand in the
	// middle of it.
	const ROW: [number, number][] = [
		[0, 0],
		[17.5, 52],
		[3.3, 41],
		[1.2, 66],
		[6.6, 33],
		[11.9, 70],
		[7.3, 50],
		[2.7, 12],
		[-1.9, 82],
		[-6.5, 20],
		[17.1, 66],
		[-8.6, 2]
	];
	const JOIN_ORDER = [5, 6, 4, 7, 3, 8, 2, 9, 1, 10, 0, 11];
	const PILE = 160;
	// A repeatable random number for each person (0 to 1), so everyone always stands in the same spot.
	const random = (i: number, salt: number) => {
		const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
		return x - Math.floor(x);
	};
	type Box = { x0: number; x1: number; y0: number };
	let limits: Box | undefined;
	let crowdEl: HTMLElement | undefined = $state();
	/** How far people may go, in the crowd's design pixels: centers out to the window's sides, and tops up to half a
	 * person above the page's top (so each one shows at least half); no bottom. Measured once, when the crowd first
	 * grows past its pile; after that everyone scales with the page, like everything else on it. */
	function pageLimits(): Box {
		const box = crowdEl?.getBoundingClientRect();
		if (!box) return { x0: -349, x1: 1415, y0: -1500 };
		const px = box.width / 1050;
		return {
			x0: -box.left / px,
			x1: (document.documentElement.clientWidth - box.left) / px,
			y0: -(box.top + scrollY) / px - 96
		};
	}
	// In one column (windows under 1120px wide: below.css) the room is a different shape: the card is only as wide as the
	// row, with nothing beside it, so the pile fills a rectangle across the card instead (the crowd's box: 1050 by 330,
	// tops from 0 to 137), and the oval starts that shape too. Then it spills out over the page just the same.
	// (Switching layouts lays everyone out again.)
	let narrow = $state(false);
	$effect(() => {
		const query = matchMedia('(max-width: 1119px)');
		const update = () => {
			if (narrow === query.matches) return;
			spots.length = 0;
			limits = undefined;
			narrow = query.matches;
		};
		update();
		query.addEventListener('change', update);
		return () => query.removeEventListener('change', update);
	});
	// The oval: its middle, its size when it starts (fitting the pile's room: 1292 by 68, or the one column's 1050 by
	// 274), and how much wider than tall it starts, getting rounder as it grows.
	const oval = () =>
		narrow
			? { x: 525, y: 68, start: Math.PI * 525 * 137, aspect: 3.8 }
			: { x: 525, y: 26, start: Math.PI * 646 * 34, aspect: 19 };
	function nextSpot(i: number): Spot {
		if (i < ROW.length) {
			const at = JOIN_ORDER[i];
			return { x: 85 + 80 * at, y: ROW[at][1], tilt: ROW[at][0], layer: 'row' };
		}
		const tilt = 6.8 + (random(i, 3) - 0.5) * 30;
		if (i < PILE && narrow) {
			// Evenly across the card (a person's half-width in from its sides), at random heights in its box.
			const x = 78.5 + ((i * 0.618034) % 1) * 893;
			return { x, y: random(i, 2) * 137, tilt, layer: random(i, 1) < 0.5 ? 'back' : 'front' };
		}
		if (i < PILE) {
			// Evenly along the card, from x -121 to 1171 (a person's half-width in from its edges), by the golden ratio;
			// tops from just under the sentence above (higher at the sides, past its ends) to just over the one below.
			const x = -121 + ((i * 0.618034) % 1) * 1292;
			const highest = x > 146 && x < 922 ? -8 : -95;
			const y = highest + random(i, 2) * (60 - highest);
			return { x, y, tilt, layer: random(i, 1) < 0.5 ? 'back' : 'front' };
		}
		limits ??= pageLimits();
		// The oval's area after k more people, each adding 1200 square design pixels at first and more as it grows
		// (1200 * (1 + k / 400)^0.7, added up).
		const k = i - PILE;
		const { x: MIDDLE_X, y: MIDDLE_Y, start, aspect: wide } = oval();
		const area = start + 282_353 * ((1 + k / 400) ** 1.7 - 1);
		const aspect = 1 + (wide - 1) * (start / area);
		const [rx, ry] = [Math.sqrt((area / Math.PI) * aspect), Math.sqrt(area / Math.PI / aspect)];
		// Anywhere inside it (every other person), or around its edge, from 80% to 115% of the way out; in a direction
		// that stays on the page (a few tries; else the nearest place that does).
		const inside = random(i, 8) < 0.5;
		for (let t = 0; ; t++) {
			const angle = random(i, 10 + t) * 2 * Math.PI;
			const reach = inside ? Math.sqrt(random(i, 30 + t)) : 0.8 + 0.35 * random(i, 30 + t);
			const x = MIDDLE_X + rx * reach * Math.cos(angle);
			const y = MIDDLE_Y + ry * reach * Math.sin(angle);
			const fits = x >= limits.x0 && x <= limits.x1 && y >= limits.y0;
			if (fits || t === 8) {
				return { x: Math.min(Math.max(x, limits.x0), limits.x1), y: Math.max(y, limits.y0), tilt, layer: 'front' };
			}
		}
	}
	// Everyone so far, worked out once each (the crowd only ever adds to the end).
	const spots: Spot[] = [];
	const crowd = $derived.by(() => {
		void narrow; // (laid out again when the layout switches)
		while (spots.length < people) spots.push(nextSpot(spots.length));
		return spots.slice(0, people);
	});
	const count = (n: number) => n.toLocaleString('en-US');

	// New people pop up from their feet with a little bounce (pop.ts), one after another, all within about 0.7s however
	// many there are; people leaving shrink away quickly.
	let joinedAfter = 0; // how many were already there when more joined (for the one-after-another delay)
	function popInTurn(node: Element, { i }: { i: number }) {
		const gap = Math.min(35, 700 / Math.max(1, people - joinedAfter));
		return popIn(node, { delay: Math.max(0, i - joinedAfter) * gap });
	}
	function change(by: number) {
		joinedAfter = people;
		friends = Math.max(MIN, friends + by);
	}
	const s = (n: number, one: string, many: string) => (n === 1 ? one : many);
</script>

<p class="what-imagine-line what-imagine-line--1 below-copy" aria-live="polite">
	You high-five
	<span class="what-stepper">
		<button
			type="button"
			class="what-stepper-up"
			aria-label="More friends"
			onclick={() => change(1)}
			{@attach buttonSound(SOUNDS.mxMaster3)}
		></button>
		<strong>{count(friends)}</strong>
		<button
			type="button"
			class="what-stepper-down"
			aria-label="Fewer friends"
			disabled={friends <= MIN}
			onclick={() => change(-1)}
			{@attach buttonSound(SOUNDS.mxMaster3)}
		></button>
	</span>
	{s(friends, 'friend', 'friends')}.
</p>
<p class="what-imagine-line what-imagine-line--2 below-copy">
	{friends === 1 ? 'Your friend high-fives' : 'Each of them high-fives'}
	{count(friends)} more {s(friends, 'person', 'people')}.
</p>
<div class="what-crowd" aria-hidden="true" bind:this={crowdEl}>
	{#each crowd as spot, i (i)}
		<img
			src={stickFigure}
			alt=""
			width="157"
			height="193"
			class="what-crowd-{spot.layer}"
			style:--fx={spot.x}
			style:--fy={spot.y}
			style:--tilt="{spot.tilt}deg"
			in:popInTurn={{ i }}
			out:popOut
		/>
	{/each}
</div>
<p class="what-imagine-total below-copy" aria-live="polite"><em>{count(people)} people got a high-five!</em></p>
