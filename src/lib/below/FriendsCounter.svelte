<script lang="ts">
	import stickFigure from '#lib/assets/images/below/stick-figure.svg';
	import { popIn, popOut } from '#lib/below/pop.ts';
	import { buttonSound, SOUNDS } from '#lib/sounds.ts';

	const MIN = 1;
	let friends = $state(3);
	const people = $derived(friends + friends * friends);

	type Spot = { x: number; y: number; tilt: number; layer: 'back' | 'row' | 'front' };
	// [tilt, y]: the drawing leans 6.8deg left, so a tilt of 6.8 stands upright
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
	// deterministic per person so everyone keeps their spot
	const random = (i: number, salt: number) => {
		const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
		return x - Math.floor(x);
	};
	type Box = { x0: number; x1: number; y0: number };
	let limits: Box | undefined;
	let crowdEl: HTMLElement | undefined = $state();
	// centers within the window's sides, tops at most half a person above the page's top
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
	let narrow = $state(false);
	$effect(() => {
		const query = matchMedia('not all and (min-width: 1120px)');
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
	function nextSpot(i: number): Spot {
		if (i < ROW.length) {
			const at = JOIN_ORDER[i];
			return { x: 85 + 80 * at, y: ROW[at][1], tilt: ROW[at][0], layer: 'row' };
		}
		const tilt = 6.8 + (random(i, 3) - 0.5) * 30;
		if (i < PILE && narrow) {
			const x = 78.5 + ((i * 0.618034) % 1) * 893;
			return { x, y: random(i, 2) * 137, tilt, layer: random(i, 1) < 0.5 ? 'back' : 'front' };
		}
		if (i < PILE) {
			const x = -121 + ((i * 0.618034) % 1) * 1292;
			const highest = x > 146 && x < 922 ? -8 : -95;
			const y = highest + random(i, 2) * (60 - highest);
			return { x, y, tilt, layer: random(i, 1) < 0.5 ? 'back' : 'front' };
		}
		limits ??= pageLimits();
		const k = i - PILE;
		// the starting ellipse fits the pile's room: 1050 by 274 in one column, 1292 by 68 beside it
		const [middleY, start, wide] = narrow ? [68, Math.PI * 525 * 137, 3.8] : [26, Math.PI * 646 * 34, 19];
		// person k adds 1200 * (1 + k / 400) ** 0.7 square design pixels, integrated
		const area = start + 282_353 * ((1 + k / 400) ** 1.7 - 1);
		const aspect = 1 + (wide - 1) * (start / area);
		const [rx, ry] = [Math.sqrt((area / Math.PI) * aspect), Math.sqrt(area / Math.PI / aspect)];
		const inside = random(i, 8) < 0.5;
		for (let t = 0; ; t++) {
			const angle = random(i, 10 + t) * 2 * Math.PI;
			const reach = inside ? Math.sqrt(random(i, 30 + t)) : 0.8 + 0.35 * random(i, 30 + t);
			const x = 525 + rx * reach * Math.cos(angle);
			const y = middleY + ry * reach * Math.sin(angle);
			const fits = x >= limits.x0 && x <= limits.x1 && y >= limits.y0;
			if (fits || t === 8) {
				return { x: Math.min(Math.max(x, limits.x0), limits.x1), y: Math.max(y, limits.y0), tilt, layer: 'front' };
			}
		}
	}
	const spots: Spot[] = [];
	const crowd = $derived.by(() => {
		void narrow;
		while (spots.length < people) spots.push(nextSpot(spots.length));
		return spots.slice(0, people);
	});
	const count = (n: number) => n.toLocaleString('en-US');

	let joinedAfter = 0;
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

<p class="below-what-imagine-line below-what-imagine-line--1 below-copy" aria-live="polite">
	You high-five
	<span class="below-what-stepper">
		<button
			type="button"
			class="below-what-stepper-up"
			aria-label="More friends"
			onclick={() => change(1)}
			{@attach buttonSound(SOUNDS.mxMaster3)}
		></button>
		<strong>{count(friends)}</strong>
		<button
			type="button"
			class="below-what-stepper-down"
			aria-label="Fewer friends"
			disabled={friends <= MIN}
			onclick={() => change(-1)}
			{@attach buttonSound(SOUNDS.mxMaster3)}
		></button>
	</span>
	{s(friends, 'friend', 'friends')}.
</p>
<p class="below-what-imagine-line below-what-imagine-line--2 below-copy">
	{friends === 1 ? 'Your friend high-fives' : 'Each of them high-fives'}
	{count(friends)} more {s(friends, 'person', 'people')}.
</p>
<div class="below-what-crowd" aria-hidden="true" bind:this={crowdEl}>
	{#each crowd as spot, i (i)}
		<img
			src={stickFigure}
			alt=""
			width="157"
			height="193"
			class="below-what-crowd-{spot.layer}"
			style:--fx={spot.x}
			style:--fy={spot.y}
			style:--tilt="{spot.tilt}deg"
			in:popInTurn={{ i }}
			out:popOut
		/>
	{/each}
</div>
<p class="below-what-imagine-total below-copy" aria-live="polite"><em>{count(people)} people got a high-five!</em></p>
