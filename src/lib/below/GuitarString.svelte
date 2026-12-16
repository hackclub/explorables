<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import { prefersReducedMotion } from 'svelte/motion';
	import { playGuitar, preload, retuneGuitar, setGuitarVolume } from '#lib/guitar-sound.ts';

	// guitar tablature order: high E on top
	const STRINGS = [
		{ name: 'high E', hz: 329.63, thick: 2.5 },
		{ name: 'B', hz: 246.94, thick: 3 },
		{ name: 'G', hz: 196, thick: 3.5 },
		{ name: 'D', hz: 146.83, thick: 4 },
		{ name: 'A', hz: 110, thick: 4.75 },
		{ name: 'low E', hz: 82.41, thick: 5.5 }
	];
	const [NUT, BRIDGE, TOP, GAP, FRETS] = [80, 1166, 150, 40, 12];
	// equal temperament: each fret is a semitone, so fret 12 halves the string
	const fretX = (fret: number) => NUT + (BRIDGE - NUT) * (1 - 2 ** (-fret / 12));
	const NECK_END = fretX(FRETS) + 40;
	const BODY = { x0: NECK_END + 24, x1: BRIDGE + 14 };
	const stringY = (i: number) => TOP + i * GAP;
	const BOTTOM = stringY(STRINGS.length - 1);
	const fingerX = (fret: number) => fretX(fret) - Math.min(18, (fretX(fret) - fretX(fret - 1)) * 0.3);
	const hzOf = (string: number, fret: number) => STRINGS[string].hz * 2 ** (fret / 12);
	function fretAt(x: number) {
		for (let fret = 1; fret <= FRETS; fret++) if (x < fretX(fret)) return fret;
		return FRETS;
	}

	let fingers = $state(STRINGS.map(() => 0));
	type Pluck = { fret: number; hz: number; at: number; dir: 1 | -1 };
	let plucks: (Pluck | null)[] = $state(STRINGS.map(() => null));
	let soundOn = $state(true);
	let now = $state(0);
	let hover: { string: number; fret: number } | null = $state(null);
	let focused: number | null = $state(null);

	let frame = 0;
	let reducedMotion = false;
	function tick(t: number) {
		now = t;
		reducedMotion = prefersReducedMotion.current;
		const next = !note || t - note.at > 4500 ? queue.shift() : undefined;
		if (next) note = { ...next, at: t };
		const busy = plucks.some((p) => p && t - p.at < 3000) || (note && t - note.at < 6500) || queue.length;
		frame = busy ? requestAnimationFrame(tick) : 0;
	}
	const wake = () => {
		if (!frame) frame = requestAnimationFrame(tick);
	};
	const shaking = (i: number) => {
		const p = plucks[i];
		return Boolean(p && now - p.at < 3000);
	};
	function shape(i: number) {
		const p = plucks[i];
		const y = stringY(i);
		if (!p || !shaking(i)) return `M ${NUT} ${y} L ${BRIDGE} ${y}`;
		const from = p.fret ? fretX(p.fret) : NUT;
		const age = Math.max(0, now - p.at) / 1000;
		// the fundamental slowed 50 times so the shaking is visible
		const swing = reducedMotion ? 1 : Math.cos(2 * Math.PI * (p.hz / 50) * age);
		const bend = 14 * Math.exp(-age / 0.9) * swing * p.dir;
		return `M ${from} ${y} Q ${(from + BRIDGE) / 2} ${y + 2 * bend} ${BRIDGE} ${y}`;
	}

	let recent: { string: number; fret: number; at: number }[] = [];
	const lastFret = STRINGS.map(() => 0);
	let count = 0;
	function pluck(string: number, dir: 1 | -1 = 1) {
		const fret = fingers[string];
		const hz = hzOf(string, fret);
		const at = performance.now();
		plucks[string] = { fret, hz, at, dir };
		playGuitar(hz, `string-${string}`);
		wake();
		count += 1;
		recent = [...recent.filter((r) => at - r.at < 900 && r.string !== string), { string, fret, at }];
		notice(string, fret);
		if (fret) lastFret[string] = fret;
	}
	function place(string: number, fret: number) {
		const p = plucks[string];
		if (p && shaking(string) && p.fret !== fret) {
			const hz = hzOf(string, fret);
			retuneGuitar(`string-${string}`, p.hz, hz);
			plucks[string] = { ...p, fret, hz };
		}
		fingers[string] = fret;
		used.neck = true;
	}

	let svg: SVGSVGElement | undefined = $state();
	const held = new Map<number, number>();
	const strums = new Map<number, { nearest: number; plucked: boolean }>();
	const last = new Map<number, DOMPoint>();
	function point(event: PointerEvent) {
		const matrix = svg?.getScreenCTM();
		return matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()) : null;
	}
	const nearestString = (y: number) => Math.min(STRINGS.length - 1, Math.max(0, Math.round((y - TOP) / GAP)));
	const onNeck = (x: number) => x >= NUT - 20 && x <= NECK_END;
	const overBody = (x: number) => x >= BODY.x0 - 20 && x <= BODY.x1;
	function down(event: PointerEvent) {
		const p = point(event);
		if (!p || p.y < TOP - GAP / 2 - 10 || p.y > BOTTOM + GAP / 2 + 10) return;
		const string = nearestString(p.y);
		if (onNeck(p.x)) {
			event.preventDefault();
			const fret = fretAt(p.x);
			if (event.pointerType === 'touch') {
				place(string, fret);
				held.set(event.pointerId, string);
			} else place(string, fingers[string] === fret ? 0 : fret);
		} else if (overBody(p.x)) {
			event.preventDefault();
			svg?.setPointerCapture(event.pointerId);
			used.body = true;
			const touching = Math.abs(p.y - stringY(string)) < 12;
			if (touching) pluck(string);
			strums.set(event.pointerId, { nearest: string, plucked: touching });
		}
	}
	function onLetter(x: number, y: number) {
		const position = document.caretPositionFromPoint?.(x, y);
		const range = position ? null : document.caretRangeFromPoint?.(x, y);
		const node = position?.offsetNode ?? range?.startContainer;
		const offset = position?.offset ?? range?.startOffset ?? 0;
		if (!(node instanceof Text)) return false;
		const letter = document.createRange();
		for (const at of [offset - 1, offset]) {
			if (at < 0 || at >= node.length) continue;
			letter.setStart(node, at);
			letter.setEnd(node, at + 1);
			for (const box of letter.getClientRects()) {
				if (x >= box.left - 2 && x <= box.right + 2 && y >= box.top - 2 && y <= box.bottom + 2) return true;
			}
		}
		return false;
	}
	function pressedAnywhere(event: PointerEvent) {
		const p = point(event);
		if (p) last.set(event.pointerId, p);
		// a mouse press in the card strums instead of selecting text, except on a letter or the button
		const target = event.target instanceof Element ? event.target : null;
		const card = svg?.parentElement;
		if (event.pointerType === 'touch' || !target || !card?.contains(target) || target.closest('button')) return;
		if (!onLetter(event.clientX, event.clientY)) event.preventDefault();
	}
	function sweep(event: PointerEvent) {
		const p = point(event);
		if (!p) return;
		const strum = strums.get(event.pointerId);
		const from = last.get(event.pointerId);
		if (from && (strum || (event.pointerType !== 'touch' && event.buttons & 1))) {
			const dir = p.y > from.y ? 1 : -1;
			const crossed = STRINGS.map((_, i) => i).filter((i) => {
				if ((stringY(i) - from.y) * (stringY(i) - p.y) >= 0) return false;
				const t = (stringY(i) - from.y) / (p.y - from.y);
				return overBody(from.x + t * (p.x - from.x));
			});
			for (const i of dir > 0 ? crossed : crossed.reverse()) pluck(i, dir);
			if (crossed.length) {
				used.body = true;
				if (strum) strum.plucked = true;
			}
		}
		if (last.has(event.pointerId)) last.set(event.pointerId, p);
		const near =
			event.pointerType === 'mouse' && !event.buttons && onNeck(p.x) && Math.abs(p.y - (TOP + BOTTOM) / 2) < GAP * 3;
		hover = near ? { string: nearestString(p.y), fret: fretAt(p.x) } : null;
	}
	function up(event: PointerEvent) {
		last.delete(event.pointerId);
		const string = held.get(event.pointerId);
		if (string !== undefined) {
			held.delete(event.pointerId);
			if (![...held.values()].includes(string)) place(string, 0);
		}
		const strum = strums.get(event.pointerId);
		if (strum) {
			strums.delete(event.pointerId);
			if (!strum.plucked && event.type === 'pointerup') pluck(strum.nearest);
		}
	}
	function onKey(event: KeyboardEvent, string: number) {
		if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
			event.preventDefault();
			place(string, Math.min(FRETS, Math.max(0, fingers[string] + (event.key === 'ArrowRight' ? 1 : -1))));
		} else if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			used.body = true;
			pluck(string);
		}
	}

	const used = $state({ neck: false, body: false });
	const seen = new Set<string>();
	type Note = { id: string; text: string; x: number; at: number };
	let note = $state<Note | null>(null);
	const queue: Omit<Note, 'at'>[] = [];
	let chordHint = $state(false);
	let heardOpen = false;
	let openTimer = 0;
	let heardFretted = false;
	const E_MINOR = [0, 0, 0, 2, 2, 0];
	function say(id: string, text: string, x: number) {
		if (seen.has(id)) return false;
		seen.add(id);
		const t = performance.now();
		if (!note || t - note.at > 6000) note = { id, text, x, at: t };
		else queue.push({ id, text, x });
		wake();
		return true;
	}
	function notice(string: number, fret: number) {
		const strummed = recent.length >= 3;
		const middle = ((fret ? fretX(fret) : NUT) + BRIDGE) / 2;
		if (chordHint && strummed && fingers.every((f, i) => f === E_MINOR[i])) {
			if (say('em', 'E minor! Every chord is just fingers making strings shorter.', fretX(2))) chordHint = false;
		} else if (fret === 12 && heardOpen) {
			say(
				'octave',
				'Halfway along: half as long, so it shakes twice as fast. The same note, one octave up!',
				fretX(12)
			);
		} else if (fret && lastFret[string] && fret > lastFret[string] && seen.has('finger')) {
			say('closer', 'Further along: an even shorter string shakes faster, so the note is higher.', fingerX(fret));
		} else if (fret && heardOpen) {
			say(
				'finger',
				'Higher! Your finger stops the string, so only the part past it shakes. Shorter shakes faster.',
				middle
			);
		} else if (fret) {
			say('try-open', 'Now lift that finger and play the string again. Hear the difference?', fingerX(fret));
		} else if (heardFretted && !seen.has('finger')) {
			say('finger', 'Lower! With no finger, the whole string shakes. Longer shakes slower.', middle);
		} else if (!openTimer) {
			// waits so a strum counts as one pluck
			openTimer = window.setTimeout(() => {
				openTimer = 0;
				if (recent.length >= 3) {
					say('thick', 'Thick strings shake slowly and sound low. Thin ones shake fast and sound high.', middle);
				}
				say('try-finger', 'Now press a string down over here, then play it again.', fretX(5));
			}, 400);
		}
		if (fret) heardFretted = true;
		else heardOpen = true;
		if (!chordHint && !seen.has('em') && seen.has('finger') && count >= 12) {
			if (say('try-chord', 'Try a chord: put fingers on the two pale dots, then strum.', fretX(2))) chordHint = true;
		}
	}
	const showing = $derived(note && now - note.at < 6000 ? note : null);

	$effect(() => setGuitarVolume(soundOn ? 1 : 0));
	$effect(() => () => {
		cancelAnimationFrame(frame);
		clearTimeout(openTimer);
	});
	const preloadNear: Attachment<HTMLElement> = (el) => {
		const observer = new IntersectionObserver(
			([entry]) => {
				if (!entry.isIntersecting) return;
				preload();
				observer.disconnect();
			},
			{ rootMargin: '600px 0px' }
		);
		observer.observe(el);
		return () => observer.disconnect();
	};
	const ghost = (i: number) => {
		const fret = focused === i ? fingers[i] : hover?.string === i && !fingers[i] ? hover.fret : 0;
		return fret ? fingerX(fret) : null;
	};
</script>

<svelte:window onpointerdown={pressedAnywhere} onpointermove={sweep} onpointerup={up} onpointercancel={up} />

<p class="below-guitar-title" class:is-hidden={showing} {@attach preloadNear}>
	Why does pressing a guitar string make a higher note?
</p>
<svg
	class="below-guitar-neck"
	viewBox="0 100 1246 300"
	role="group"
	aria-label="A guitar: put fingers on the neck, and strum the body"
	bind:this={svg}
	onpointerdown={down}
	onpointerleave={() => (hover = null)}
	oncontextmenu={(event) => event.preventDefault()}
>
	<rect
		x={BODY.x0}
		y={TOP - 26}
		width={BODY.x1 - BODY.x0}
		height={BOTTOM - TOP + 52}
		rx="12"
		class="below-guitar-body"
	/>
	<text
		x={(BODY.x0 + BRIDGE) / 2}
		y={(TOP + BOTTOM) / 2 + 12}
		class="below-guitar-body-label"
		class:is-used={used.body}
	>
		pluck a string
	</text>
	<rect
		x={NUT - 14}
		y={TOP - 26}
		width={NECK_END - NUT + 14}
		height={BOTTOM - TOP + 52}
		rx="12"
		class="below-guitar-board"
	/>
	{#each [3, 5, 7, 9] as fret (fret)}
		<circle cx={(fretX(fret - 1) + fretX(fret)) / 2} cy={(TOP + BOTTOM) / 2} r="8" class="below-guitar-dot" />
	{/each}
	<circle cx={(fretX(11) + fretX(12)) / 2} cy={TOP + GAP * 1.5} r="8" class="below-guitar-dot" />
	<circle cx={(fretX(11) + fretX(12)) / 2} cy={TOP + GAP * 3.5} r="8" class="below-guitar-dot" />
	{#each { length: FRETS } as _, i (i)}
		<line x1={fretX(i + 1)} y1={TOP - 18} x2={fretX(i + 1)} y2={BOTTOM + 18} class="below-guitar-fret" />
	{/each}
	<rect x={NUT - 14} y={TOP - 26} width="14" height={BOTTOM - TOP + 52} rx="4" class="below-guitar-end" />
	<rect x={BRIDGE} y={TOP - 26} width="14" height={BOTTOM - TOP + 52} rx="4" class="below-guitar-end" />

	{#each STRINGS as string, i (string.name)}
		{@const p = plucks[i]}
		{@const ghostX = ghost(i)}
		<g
			class="below-guitar-string"
			class:is-shaking={shaking(i)}
			role="button"
			tabindex="0"
			aria-label="The {string.name} string, {fingers[i]
				? `pressed down ${fingers[i]} ${fingers[i] === 1 ? 'step' : 'steps'} along`
				: 'open'}: Enter plucks it; left and right arrows move the finger."
			onkeydown={(event) => onKey(event, i)}
			onfocus={() => (focused = i)}
			onblur={() => (focused = null)}
		>
			{#if p?.fret && shaking(i)}
				<line
					x1={NUT}
					y1={stringY(i)}
					x2={fretX(p.fret)}
					y2={stringY(i)}
					stroke-width={string.thick}
					class="below-guitar-still"
				/>
			{/if}
			<path d={shape(i)} stroke-width={string.thick} class="below-guitar-live" />
			{#if fingers[i]}
				<circle cx={fingerX(fingers[i])} cy={stringY(i)} r="12" class="below-guitar-finger" />
			{/if}
			{#if ghostX !== null}
				<circle cx={ghostX} cy={stringY(i)} r="12" class="below-guitar-finger below-guitar-finger--ghost" />
			{/if}
			{#if chordHint && E_MINOR[i] && fingers[i] !== E_MINOR[i]}
				<circle
					cx={fingerX(E_MINOR[i])}
					cy={stringY(i)}
					r="12"
					class="below-guitar-finger below-guitar-finger--ghost"
				/>
			{/if}
		</g>
	{/each}
</svg>

{#if used.body && !used.neck && !showing}
	<p class="below-guitar-note below-guitar-note--hint" style:--x={(NUT + NECK_END) / 2}>Press a string down here</p>
{/if}
{#key showing?.id}
	{#if showing}
		<p class="below-guitar-note" style:--x={showing.x} aria-live="polite">{showing.text}</p>
	{/if}
{/key}

<button
	type="button"
	class="below-guitar-sound"
	aria-pressed={soundOn}
	onclick={() => (soundOn = !soundOn)}
	aria-label="Sound"
>
	<svg viewBox="0 0 24 24" aria-hidden="true">
		<path d="M4 9h4l5-4v14l-5-4H4z" />
		{#if soundOn}
			<path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" class="below-guitar-sound-waves" />
		{:else}
			<path d="M16.5 9.5l5 5m0-5l-5 5" class="below-guitar-sound-waves" />
		{/if}
	</svg>
</button>
