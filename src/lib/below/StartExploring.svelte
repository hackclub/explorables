<script lang="ts">
	// "Let's start exploring!": the four steps, on the sky (from the design's long frame: its top, y 3333, is this
	// section's 0). Each step is a spiky numbered star and a white box; between them, the example questions, the guitar
	// string to play, a word of encouragement from Orpheus, how teams work, voting, and, on a blue band, some of the
	// prizes.
	import './below.css';
	import './start.css';
	import arrow from '#lib/assets/images/below/steps-arrow.svg';
	import bubbleTail from '#lib/assets/images/below/steps-bubble-tail.svg';
	import cursor from '#lib/assets/images/below/steps-cursor.svg?raw';
	import ideaBus from '#lib/assets/images/below/idea-bus.webp';
	import ideaGuitar from '#lib/assets/images/below/idea-guitar.webp';
	import ideaTree from '#lib/assets/images/below/idea-tree.webp';
	import orpheus from '#lib/assets/images/below/orpheus-peek.webp';
	import heart from '#lib/assets/images/below/icon-heart.svg?raw';
	import search from '#lib/assets/images/below/icon-search.svg?raw';
	import stickFigure from '#lib/assets/images/below/stick-figure.svg';
	import trail from '#lib/assets/images/below/trail-steps.svg?raw';
	import band from '#lib/assets/images/below/prizes-band.svg?raw';
	import cardputer from '#lib/assets/images/below/prize-cardputer.webp';
	import catPrinter from '#lib/assets/images/below/prize-cat-printer.webp';
	import charmera from '#lib/assets/images/below/prize-charmera.webp';
	import magazine from '#lib/assets/images/below/prize-magazine.webp';
	import otamatone from '#lib/assets/images/below/prize-otamatone.webp';
	import pinecil from '#lib/assets/images/below/prize-pinecil.webp';
	import pinetime from '#lib/assets/images/below/prize-pinetime.webp';
	import stylophone from '#lib/assets/images/below/prize-stylophone.webp';
	import wacom from '#lib/assets/images/below/prize-wacom.webp';
	import BrowserBar from '#lib/below/BrowserBar.svelte';
	import GuitarString from '#lib/below/GuitarString.svelte';
	import { hopOnClick } from '#lib/below/hop.ts';
	import { popIn } from '#lib/below/pop.ts';
	import { floatingWord } from '#lib/floating-word.ts';
	import { buttonSound, SOUNDS } from '#lib/sounds.ts';
	import { inlineSvg } from '#lib/inline-svg.ts';
	import type { Attachment } from 'svelte/attachments';

	type Matrix = [number, number, number, number, number, number];
	// The design's 11-point star (363.7 square, inner radius 72%), turned and placed by each step's matrix.
	const STAR_POINTS =
		'181.9,0 218.8,56.2 280.2,28.9 280.8,96.1 347.3,106.3 311.5,163.2 361.9,207.7 301,236.3 319.3,301 252.7,292 233.1,356.4 181.9,312.8 130.6,356.4 111.1,292 44.4,301 62.8,236.3 1.9,207.7 52.3,163.2 16.4,106.3 82.9,96.1 83.5,28.9 145,56.2';
	type Step = {
		n: number;
		color: string;
		star: Matrix;
		number: Matrix; // the number's box (its width: numberWidth, 120 tall)
		numberWidth: number;
		box: [number, number, number, number]; // x, y, width, height
		text: [number, number, number]; // x, y, width
		align?: 'right';
		title: string;
		body?: string;
	};
	const STEPS: Step[] = [
		{
			n: 1,
			color: 'var(--sky-blue)',
			star: [0.76, 0.65, -0.65, 0.76, 459.568, 295.672],
			number: [0.981, -0.193, 0.193, 0.981, 444.543, 497.631],
			numberWidth: 46,
			box: [516, 459, 907, 187],
			text: [668, 488, 728],
			title: "Find a problem that you're interested in.",
			body: "What's a question that keeps bugging you in the communities that you're in?"
		},
		{
			n: 2,
			color: 'var(--green)',
			star: [0.934, 0.357, -0.357, 0.934, 1399.736, 1103.729],
			number: [0.995, 0.101, -0.101, 0.995, 1485.078, 1273.656],
			numberWidth: 65,
			box: [516, 1279, 1031, 122],
			text: [568, 1318, 757],
			title: 'Make a website that explains it through play!'
		},
		{
			n: 3,
			color: 'var(--magenta)',
			star: [0.934, 0.357, -0.357, 0.934, 367.727, 2193],
			number: [0.991, 0.131, -0.131, 0.991, 456.998, 2362.48],
			numberWidth: 63,
			box: [519, 2368, 904, 194],
			text: [665, 2405, 709],
			title: 'Ship it, and let the world try it!',
			body: 'Check out and vote on explorables built by other teens too :)'
		},
		{
			n: 4,
			color: 'var(--blue)',
			star: [0.934, 0.357, -0.357, 0.934, 1412.729, 2934],
			number: [0.982, -0.19, 0.19, 0.982, 1471.729, 3116],
			numberWidth: 70,
			box: [516, 3088, 944, 178],
			text: [555, 3113, 764],
			align: 'right',
			title: 'Get prizes!',
			body: 'The more explorables you make, the more prizes you get. Shipped to your house!'
		}
	];

	// The example questions: each card's matrix (378 by 324), its caption's top, its picture (x, y, width, height and
	// turn, in the card's own pixels: over a pale star, the same on every card), and its colors.
	type Question = {
		text: string;
		matrix: Matrix;
		captionY: number;
		art: { src: string; box: [number, number, number, number]; turn: number };
		featured?: boolean;
	};
	const QUESTIONS: Question[] = [
		{
			text: 'Why do buses always come in pairs?',
			matrix: [0.996, 0.094, -0.094, 0.996, 34.555, 17.656],
			captionY: 232,
			art: { src: ideaBus, box: [56, 77.1, 268, 135.3], turn: -13.35 }
		},
		{
			text: 'Why does pressing a guitar string make a higher note?',
			matrix: [0.997, -0.074, 0.074, 0.997, 453.996, 45.59],
			captionY: 237,
			art: { src: ideaGuitar, box: [75.5, 36.5, 246, 199], turn: 4.24 },
			featured: true
		},
		{
			text: 'Why is the street hotter than the park?',
			matrix: [1, 0.024, -0.024, 1, 895.775, 4.656],
			captionY: 238,
			art: { src: ideaTree, box: [98.5, 43.9, 178, 183], turn: -18.06 }
		}
	];
	// The pale star behind each picture (135.1 by 156, at 121, 61 in the card, turned 30deg back).
	const IDEA_STAR =
		'M67.55 0L95.24 30.04L135.1 39L122.93 78L135.1 117L95.24 125.96L67.55 156L39.86 125.96L0 117L12.17 78L0 39L39.86 30.04Z';

	// The voting crowd: each stick figure's matrix in the design (its drawing has 4px of margin for the line's width).
	const VOTERS: Matrix[] = [
		[0.98, -0.198, 0.198, 0.98, 4.826, 82.525],
		[0.999, 0.047, -0.047, 0.999, 147.223, 128.846],
		[0.983, -0.185, 0.185, 0.983, 269.996, 153.639],
		[0.994, 0.106, -0.106, 0.994, 429.723, 162.646],
		[0.999, 0.04, -0.04, 0.999, 922.43, 100.996],
		[0.977, -0.215, 0.215, 0.977, 1064.996, 159.059],
		[0.988, 0.153, -0.153, 0.988, 1212.258, 14.998]
	];

	// Voting: each click sends a burst of hearts flying out from where it was clicked or tapped (from the button's own
	// heart, by keyboard), each its own random way, distance, size, spin and pink, out fast, then drifting up as it
	// fades; and brings one more voter. Voters never stop coming: they gather as a growing oval around the drawn crowd,
	// spread out evenly (a little more room each the bigger it gets, as the high-five crowd does), over
	// this section's sky, but under everything else in it, since nothing takes them away again (start.css).
	const HEART =
		'M12 21s-7.5-4.6-10-9.2C.3 8.4 2.4 4 6.4 4c2.3 0 3.9 1.3 5.6 3.2C13.7 5.3 15.3 4 17.6 4c4 0 6.1 4.4 4.4 7.8C19.5 16.4 12 21 12 21z';
	const PINKS = ['#e11970', '#ff4f93', '#ff8fbd'];
	type Heart = {
		id: number;
		ox: number;
		oy: number;
		dx: number;
		dy: number;
		spin: number;
		size: number;
		delay: number;
		time: number;
		color: string;
	};
	let hearts: Heart[] = $state([]);
	let nextHeart = 0;
	let votes = $state(0);
	let voteGroup: HTMLElement | undefined = $state();
	function vote(event: MouseEvent) {
		let [ox, oy] = [592, 142];
		const box = voteGroup?.getBoundingClientRect();
		if (box && event.detail > 0) {
			const px = box.width / 1365;
			[ox, oy] = [(event.clientX - box.left) / px, (event.clientY - box.top) / px];
		}
		if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
			for (let k = 0; k < 11; k++) {
				const angle = ((-90 + (Math.random() - 0.5) * 150) * Math.PI) / 180;
				const distance = 70 + Math.random() * 120;
				hearts.push({
					id: nextHeart++,
					ox,
					oy,
					dx: Math.cos(angle) * distance,
					dy: Math.sin(angle) * distance,
					spin: (Math.random() - 0.5) * 90,
					size: 18 + Math.random() * 22,
					delay: Math.random() * 70,
					time: 800 + Math.random() * 400,
					color: PINKS[k % PINKS.length]
				});
			}
		}
		votes += 1;
	}
	// Where each voter stands (center x and top y, in the section's design pixels): the oval's middle is the drawn
	// crowd's, and it starts a bit bigger than it (1400 by 520), wide, getting rounder as it grows; each voter adds
	// 30000 square design pixels at first, more as it grows (30000 * (1 + k / 300)^0.6, added up): roomy, since they're behind
	// everything and spreading out is where they belong. Each stands anywhere in it, evenly. Kept on the section's
	// 1920 width.
	const random = (i: number, salt: number) => {
		const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
		return x - Math.floor(x);
	};
	const [VOTE_X, VOTE_Y, VOTE_START] = [988, 2765, Math.PI * 700 * 260];
	function voterSpot(k: number) {
		const area = VOTE_START + 5_625_000 * ((1 + k / 300) ** 1.6 - 1);
		const aspect = 1 + 1.7 * (VOTE_START / area);
		const [rx, ry] = [Math.sqrt((area / Math.PI) * aspect), Math.sqrt(area / Math.PI / aspect)];
		const angle = random(k, 10) * 2 * Math.PI;
		const reach = Math.sqrt(random(k, 30));
		return {
			x: Math.min(1842, Math.max(78, VOTE_X + rx * reach * Math.cos(angle))),
			y: VOTE_Y + ry * reach * Math.sin(angle),
			tilt: (random(k, 3) - 0.5) * 30
		};
	}
	const voterSpots: { x: number; y: number; tilt: number }[] = [];
	const voters = $derived.by(() => {
		while (voterSpots.length < votes) voterSpots.push(voterSpot(voterSpots.length));
		return voterSpots.slice(0, votes);
	});
	// Some of the prizes, on the blue band under step 4, bottom to top as drawn: each picture (already turned, at twice
	// the size) with its box (x, y, width, in the section's design pixels), and its name curved around a circle near it
	// (center x and y, radius, and the angle its middle sits at, clockwise from the right). Names on the bottom half of
	// their circle run the other way round it, so they read the right way up.
	type Prize = { name: string; src: string; box: [number, number, number]; label: [number, number, number, number] };
	const PRIZES: Prize[] = [
		{ name: 'Cat Printer', src: catPrinter, box: [920.6, 3659.9, 347], label: [1047.6, 3813, 109, 322.4] },
		{ name: 'Stylophone S-1', src: stylophone, box: [670, 3279, 310.2], label: [825, 3430, 109, 228.1] },
		{ name: 'Pinecil', src: pinecil, box: [642, 3525.6, 485.9], label: [955.6, 3688.9, 109, 265.3] },
		{ name: 'Kodak Charmera', src: charmera, box: [446.7, 3342.7, 226.6], label: [559.7, 3464.7, 105.3, 267.8] },
		{ name: 'Otamatone', src: otamatone, box: [192.7, 3200, 350.9], label: [301.7, 3635.1, 105.3, 270.1] },
		{ name: 'Hack Club Magazine', src: magazine, box: [381, 3527, 290.5], label: [551, 3721, 109, 100.3] },
		{ name: 'M5Stack Cardputer', src: cardputer, box: [1019, 3292.7, 293.6], label: [1169, 3418.7, 109, 109.7] },
		{ name: 'PineTime Smartwatch', src: pinetime, box: [1466.4, 3360.3, 204], label: [1568.6, 3479.6, 109, 292.7] },
		{ name: 'Wacom Intuos S', src: wacom, box: [1195, 3539, 416.7], label: [1383, 3754, 136, 236.8] }
	];
	// A name's circle, as a path that starts opposite its middle and goes once round, so the name centers on its middle
	// (startOffset 50%): clockwise (letters outside the circle), or, on the bottom half, the other way (letters inside).
	function labelPath([x, y, r, angle]: Prize['label']) {
		const a = ((angle + 180) * Math.PI) / 180;
		const sweep = Math.sin((angle * Math.PI) / 180) > 0 ? 0 : 1;
		const [x0, y0, x1, y1] = [x + r * Math.cos(a), y + r * Math.sin(a), x - r * Math.cos(a), y - r * Math.sin(a)];
		return `M ${x0} ${y0} A ${r} ${r} 0 0 ${sweep} ${x1} ${y1} A ${r} ${r} 0 0 ${sweep} ${x0} ${y0}`;
	}
	const placed = (m: Matrix) => `--a: ${m[0]}; --b: ${m[1]}; --c: ${m[2]}; --d: ${m[3]}; --e: ${m[4]}; --f: ${m[5]};`;
	const LETTERS = [...'exploring!'];

	// The steps' stars turn slowly all the time (start.css). With the mouse anywhere in a step's part of the section,
	// from its star down to the next step's, its star eases up to twice that speed, and back down after.
	const spinStars: Attachment<HTMLElement> = (section) => {
		const stars = [...section.querySelectorAll<SVGSVGElement>('.start-star svg')];
		const rates = stars.map(() => 1);
		let mouseY: number | null = null,
			frame = 0,
			last = 0;
		const goal = (i: number) => {
			if (mouseY === null) return 1;
			const top = stars[i].getBoundingClientRect().top;
			const end = (stars[i + 1] ?? section).getBoundingClientRect()[stars[i + 1] ? 'top' : 'bottom'];
			return mouseY >= top && mouseY < end ? 2 : 1;
		};
		function tick(now: number) {
			const ease = 1 - Math.exp(-(now - last) / 250); // (about a second to get there)
			last = now;
			let easing = false;
			stars.forEach((star, i) => {
				const to = goal(i);
				rates[i] = Math.abs(to - rates[i]) < 0.002 ? to : rates[i] + (to - rates[i]) * ease;
				easing ||= rates[i] !== to;
				for (const animation of star.getAnimations()) animation.playbackRate = rates[i];
			});
			frame = easing ? requestAnimationFrame(tick) : 0;
		}
		const check = () => {
			if (frame) return;
			last = performance.now();
			frame = requestAnimationFrame(tick);
		};
		const stop = new AbortController();
		const { signal } = stop;
		section.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && ((mouseY = e.clientY), check()), {
			signal
		});
		section.addEventListener('pointerleave', () => ((mouseY = null), check()), { signal });
		addEventListener('scroll', check, { passive: true, signal }); // (scrolling moves the steps under a still mouse)
		return () => (stop.abort(), cancelAnimationFrame(frame));
	};
</script>

<section
	id="start-exploring"
	class="below-section start"
	aria-labelledby="start-heading"
	style:--h="4377"
	{@attach spinStars}
>
	<div class="below-frame">
		<!-- The voters a vote brings: first in the section, so under everything in it but its sky. -->
		<div class="start-crowd" aria-hidden="true" {@attach hopOnClick}>
			{#each voters as voter, i (i)}
				<img
					src={stickFigure}
					alt=""
					class="start-voter"
					style:--fx={voter.x}
					style:--fy={voter.y}
					style:--tilt="{voter.tilt}deg"
					width="157"
					height="193"
					in:popIn
				/>
			{/each}
		</div>
		{@html inlineSvg(trail, 'at below-trail start-trail')}
		<!-- The prizes' blue band (dashed above and below), from x -281, y 3134, under the steps. -->
		{@html inlineSvg(band, 'at below-trail start-band')}
		<h2 id="start-heading" class="at start-heading" style:--x="0" style:--y="175" style:--width="1920">
			<span class="start-heading-lead">Let's start</span>
			<!-- Each letter placed and tilted as designed (start.css); floating-word.ts makes them float. No whitespace
			     between the spans. -->
			<!-- prettier-ignore -->
			<span class="start-exploring floating-word" {@attach floatingWord()}>{#each LETTERS as letter, i (i)}<span>{letter}</span>{/each}</span>
		</h2>

		<ol class="start-steps">
			{#each STEPS as step (step.n)}
				<li class="start-step start-step--{step.n}">
					<div
						class="at start-box"
						style:--x={step.box[0]}
						style:--y={step.box[1]}
						style:--width={step.box[2]}
						style:--height={step.box[3]}
						aria-hidden="true"
					></div>
					<p
						class="at below-copy start-text"
						class:start-text--right={step.align === 'right'}
						style:--x={step.text[0]}
						style:--y={step.text[1]}
						style:--width={step.text[2]}
					>
						<strong>{step.title}</strong>
						{#if step.body}<br />{step.body}{/if}
					</p>
					<div class="start-badge" aria-hidden="true">
						<!-- Placed by its wrapper; the star itself turns (start.css). -->
						<div class="placed start-star" style={placed(step.star)}>
							<svg viewBox="0 0 363.7 363.7"><polygon points={STAR_POINTS} fill={step.color} /></svg>
						</div>
						<span class="placed start-number" style="{placed(step.number)} --width: {step.numberWidth};">{step.n}</span>
					</div>
				</li>
			{/each}
		</ol>

		<!-- The example questions, under step 1 (design pixels from x 290, y 715 of the section). -->
		<div
			class="at start-group start-questions"
			style:--x="290"
			style:--y="715"
			style:--width="1280"
			style:--height="475"
		>
			<ul>
				{#each QUESTIONS as question (question.text)}
					<li class="placed start-card" class:start-card--featured={question.featured} style={placed(question.matrix)}>
						<svg class="start-card-star" viewBox="0 0 135.1 156" aria-hidden="true"><path d={IDEA_STAR} /></svg>
						<img
							src={question.art.src}
							alt=""
							class="start-card-art"
							style:--x={question.art.box[0]}
							style:--y={question.art.box[1]}
							style:--width={question.art.box[2]}
							style:--height={question.art.box[3]}
							style:rotate="{question.art.turn}deg"
							loading="lazy"
						/>
						<span class="below-small start-card-caption" style:--caption-y={question.captionY}>{question.text}</span>
					</li>
				{/each}
			</ul>
			<p class="placed below-small start-note" style={placed([0.995, 0.099, -0.099, 0.995, 366.859, 384.867])}>
				let's say this idea!
			</p>
			<img
				src={arrow}
				alt=""
				class="at"
				style:--x="639"
				style:--y="378.8"
				style:--width="43.4"
				width="44"
				height="52"
			/>
		</div>

		<!-- The example explorable, under step 2 (from x 337, y 1459): play the guitar string from the featured question. -->
		<div
			class="at start-group browser start-guitar"
			style:--x="337"
			style:--y="1459"
			style:--width="1246"
			style:--height="478"
		>
			<BrowserBar url="your-name.com/why-pressing-a-string-makes-a-higher-note" />
			<GuitarString />
		</div>

		<!-- A word from Orpheus, under step 2 (from x 1020, y 1905). -->
		<div class="at start-group start-help" style:--x="1020" style:--y="1905" style:--width="920" style:--height="298">
			<img
				src={bubbleTail}
				alt=""
				class="at"
				style:--x="576.6"
				style:--y="121.7"
				style:--width="121.7"
				width="122"
				height="86"
			/>
			<p class="at below-small start-bubble" style:--x="4" style:--y="3" style:--width="650">
				<strong>Never made a website before?</strong><br />
				Don't worry :) We'll have plenty of guides to get you started, and a community to build alongside you!
			</p>
		</div>
		<!-- Orpheus, peeking in from the window's right edge beside the bubble (from y 1955). -->
		<img
			src={orpheus}
			alt=""
			class="edge edge--right start-orpheus"
			style:--y="1955"
			style:--width="251"
			width="251"
			height="293"
			loading="lazy"
		/>

		<!-- Voting, under step 3 (from x 305, y 2645): a link to your explorable, a vote button (it clicks, for fun, and
		     does nothing else), and a crowd (click one and they hop). -->
		<div
			class="at start-group start-vote"
			style:--x="305"
			style:--y="2645"
			style:--width="1365"
			style:--height="365"
			bind:this={voteGroup}
		>
			<div class="start-voters" aria-hidden="true" {@attach hopOnClick}>
				{#each VOTERS as m, i (i)}
					<img src={stickFigure} alt="" class="placed" style={placed(m)} width="157" height="193" />
				{/each}
			</div>
			<div class="at start-url" style:--x="162" style:--y="2" style:--width="986" aria-hidden="true">
				{@html inlineSvg(search, 'start-url-icon')}
				<span>https://your-name.com/your-awesome-explorable</span>
			</div>
			<button
				type="button"
				class="at start-vote-button"
				style:--x="543"
				style:--y="105"
				style:--width="224"
				aria-label="Vote (an example)"
				onclick={vote}
				{@attach buttonSound(SOUNDS.ps5Dull)}
			>
				{@html inlineSvg(heart, 'start-vote-heart')}
				<span>Vote!</span>
			</button>
			{@html inlineSvg(cursor, 'at start-vote-cursor')}
			{#each hearts as heart (heart.id)}
				<svg
					class="start-heart"
					viewBox="0 0 24 24"
					aria-hidden="true"
					style:--ox={heart.ox}
					style:--oy={heart.oy}
					style:--dx={heart.dx}
					style:--dy={heart.dy}
					style:--spin="{heart.spin}deg"
					style:--size={heart.size}
					style:--delay="{heart.delay}ms"
					style:--time="{heart.time}ms"
					style:color={heart.color}
					onanimationend={() => (hearts = hearts.filter((h) => h.id !== heart.id))}
				>
					<path d={HEART} fill="currentColor" />
				</svg>
			{/each}
		</div>

		<!-- Working in a team, over step 3 (from x 413, y 2093). -->
		<p class="at below-small start-teams" style:--x="413" style:--y="2093" style:--width="1082">
			You can make your project by yourself, or work in <strong>teams of up to 3</strong>.<br />
			Your explorable should have approx. 10 minutes of engaging content per team member — that is, if you have 2 team members,
			your explorable should have 20 minutes of engaging content.
		</p>

		<!-- Some of the prizes, on the band under step 4: each picture, then all their names on top. -->
		<div class="start-prizes">
			<ul aria-label="Some of the prizes">
				{#each PRIZES as prize (prize.name)}
					<li>
						<img
							src={prize.src}
							alt={prize.name}
							class="at"
							style:--x={prize.box[0]}
							style:--y={prize.box[1]}
							style:--width={prize.box[2]}
							loading="lazy"
						/>
						<span class="start-prize-name" aria-hidden="true">{prize.name}</span>
					</li>
				{/each}
			</ul>
			<svg class="at start-prize-names" viewBox="0 3134 1920 970" aria-hidden="true">
				<!-- Every outline first, then every name over them, so no outline covers a neighboring letter. -->
				{#each PRIZES as prize, i (prize.name)}
					<path id="start-prize-{i}" d={labelPath(prize.label)} fill="none" />
					<text class="start-prize-outline">
						<textPath href="#start-prize-{i}" startOffset="50%">{prize.name}</textPath>
					</text>
				{/each}
				{#each PRIZES as prize, i (prize.name)}
					<text><textPath href="#start-prize-{i}" startOffset="50%">{prize.name}</textPath></text>
				{/each}
			</svg>
			<p class="at below-copy start-more" style:--x="1418" style:--y="3966" style:--width="268">and more!</p>
		</div>
	</div>
</section>
