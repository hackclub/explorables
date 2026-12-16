import '#lib/styles/floating-word.css';
import type { Attachment } from 'svelte/attachments';
import { prefersReducedMotion } from 'svelte/motion';
import { whenBack } from '#lib/motion.ts';

// one shared loop steps every word together so their letters collide
type Body = { x: number; y: number; vx: number; vy: number; cx: number; cy: number };
type Sim = {
	/** false while the word is paused */
	begin(elapsed: number): boolean;
	step(dt: number): void;
	end(): void;
	letters: Body[];
	held: Body | null;
	/** font size and the letters' origin on the page, in px */
	fs: number;
	x0: number;
	y0: number;
};
const sims = new Set<Sim>();
const REACH = 0.3;
let running = false,
	last = 0;
function startLoop() {
	if (running) return;
	running = true;
	requestAnimationFrame((now) => {
		last = now;
		requestAnimationFrame(loop);
	});
}
function loop(now: number) {
	const elapsed = Math.min(0.05, (now - last) / 1000);
	last = now;
	const live = [...sims].filter((sim) => sim.begin(elapsed));
	if (!live.length) {
		running = false;
		return;
	}
	for (let k = Math.max(1, Math.round(elapsed * 240)), i = 0; i < k; i++) {
		for (const sim of live) sim.step(elapsed / k);
		for (let a = 0; a < live.length; a++) for (let b = a + 1; b < live.length; b++) bump(live[a], live[b]);
	}
	for (const sim of live) sim.end();
	requestAnimationFrame(loop);
}
function bump(A: Sim, B: Sim) {
	for (const L of A.letters)
		for (const M of B.letters) {
			const dx = A.x0 + (L.cx + L.x) * A.fs - B.x0 - (M.cx + M.x) * B.fs,
				dy = A.y0 + (L.cy + L.y) * A.fs - B.y0 - (M.cy + M.y) * B.fs;
			const d = Math.hypot(dx, dy),
				overlap = REACH * (A.fs + B.fs) - d;
			if (overlap <= 0 || d < 1e-6) continue;
			const nx = dx / d,
				ny = dy / d,
				a = L === A.held ? 0 : M === B.held ? 1 : 0.5,
				b = 1 - a;
			L.x += (nx * overlap * a) / A.fs;
			L.y += (ny * overlap * a) / A.fs;
			M.x -= (nx * overlap * b) / B.fs;
			M.y -= (ny * overlap * b) / B.fs;
			const closing = (L.vx * A.fs - M.vx * B.fs) * nx + (L.vy * A.fs - M.vy * B.fs) * ny;
			if (closing < 0) {
				L.vx -= (closing * a * nx) / A.fs;
				L.vy -= (closing * a * ny) / A.fs;
				M.vx += (closing * b * nx) / B.fs;
				M.vy += (closing * b * ny) / B.fs;
			}
		}
}

/** the word's letters are its <span> children, placed and tilted by the page's css */
export function floatingWord(): Attachment<HTMLElement> {
	return (word) => {
		const stop = new AbortController();
		const { signal } = stop;
		const P = {
			home: 10,
			homeReach: 1.5,
			homeWhileDragging: 0.003,
			dampNear: 6,
			nearRange: 0.5,
			shape: 300,
			shapeDamp: 31,
			shapeWhileDragging: 0.03,
			cohereFrom: 0.2,
			cohereRange: 0.8,
			cohereTurn: 0.4,
			neighbor: 10,
			neighborDamp: 1,
			bend: 200,
			bendDamp: 20,
			turnHome: 15,
			turnDamp: 3,
			stringStiff: 0.5,
			stringIters: 3,
			stringBend: 0.1,
			grabFollow: 30,
			grabWeight: 4,
			floatX: 0.036,
			floatY: 0.09,
			floatA: 4,
			damp: 2.5,
			dampFlight: 1.5,
			dampDragging: 6,
			tilt: 70,
			tiltDamp: 14,
			align: 60,
			lean: 1.5,
			tiltDragging: 400,
			swipe: 0.9,
			endSwipe: 0.45,
			swipeGain: 2.6,
			swipeMaxV: 5.5,
			wordSoak: 0.12,
			reach: 0.22,
			touchReach: 0.35,
			scrollMax: 0.35,
			scrollCatch: 100,
			scrollBounce: 0.55,
			scrollMaxV: 4,
			scrollSense: 14,
			scrollSettle: 0.3,
			scrollSmooth: 0.03,
			scrollTilt: 0.35,
			scrollTiltMax: 8,
			holdMs: 250,
			hopPop: 7,
			hopWiggle: 700,
			hopReach: 3,
			bounce: 1,
			throwSpeed: 3,
			stillSpeed: 1.5,
			stillFor: 0.25,
			goneFor: 0.35,
			pullEaseIn: 0.8
		};
		const MAX_OFF = 400,
			MAX_V = 60,
			MAX_F = 8000;
		const rnd = (a: number, b: number) => a + Math.random() * (b - a);
		const wrapDeg = (d: number) => d - 360 * Math.round(d / 360);
		const spans = [...word.children].filter((el): el is HTMLSpanElement => el.tagName === 'SPAN');
		const n = spans.length;

		let fs = parseFloat(getComputedStyle(word).fontSize);
		const letters = spans.map((el, i) => ({
			el,
			i,
			ch: el.textContent ?? '',
			mx: 0,
			my: 0,
			qx: 0,
			qy: 0,
			w: 1,
			breathTilt: 0,
			target: undefined as number | undefined,
			cx: (el.offsetLeft + el.offsetWidth / 2) / fs,
			cy: (el.offsetTop + el.offsetHeight / 2) / fs,
			r0: parseFloat(getComputedStyle(el).rotate) || 0,
			r: 0.45,
			x: 0,
			y: 0,
			vx: 0,
			vy: 0,
			a: 0,
			va: 0,
			fx: 0,
			fy: 0,
			sc: 1,
			scv: 0,
			soak: 0,
			sr: 0,
			srv: 0,
			stilt: 0,
			floaty: rnd(0.75, 1.25),
			tiltDir: rnd(-1, 1),
			w1: rnd(0.9, 1.5),
			w2: rnd(1.6, 2.4),
			p1: rnd(0, 7),
			p2: rnd(0, 7),
			p3: rnd(0, 7),
			p4: rnd(0, 7)
		}));
		type Letter = (typeof letters)[number];
		const dist = (A: Letter, B: Letter) => Math.hypot(B.cx - A.cx, B.cy - A.cy);
		const restLen = letters.slice(1).map((L, i) => dist(letters[i], L));
		const restLen2 = letters.slice(2).map((L, i) => dist(letters[i], L));
		const restDir = letters.map((_, i) => {
			const A = letters[Math.max(0, i - 1)],
				B = letters[Math.min(n - 1, i + 1)];
			return Math.atan2(B.cy - A.cy, B.cx - A.cx);
		});

		let flight: { still: number } | null = null,
			pull = 1,
			sinceFlight = Infinity;
		let offscreen = false,
			gone = 0,
			wasMissing = false;
		let visible = true,
			lifted = false,
			t = 0,
			dragMix = 0,
			cohere = 0,
			turn = 0,
			wordSoak = 0;
		let drag: { L: Letter; ox: number; oy: number; sx: number; sy: number } | null = null,
			dragged = false;
		let pending: { L: Letter; el: HTMLSpanElement; id: number; sx: number; sy: number; touch: boolean } | null = null;
		let holdTimer: ReturnType<typeof setTimeout> | undefined;
		// x, y in em from the word's top left, cx, cy in px in the window
		const pointer = { on: false, touch: false, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, t: 0, cx: 0, cy: 0 };
		let rect = word.getBoundingClientRect(),
			walls = { x0: -Infinity, x1: Infinity, y0: -Infinity, y1: Infinity };

		// measureShape output for tilt warp, so hits work before the font loads
		const SHAPES: Record<string, number[][]> = {
			e: [
				[-0.148, 0.102, 0.108],
				[0.164, 0.023, 0.086],
				[-0.07, -0.086, 0.078],
				[-0.07, 0.273, 0.078],
				[0.07, -0.086, 0.072],
				[0.148, 0.273, 0.07]
			],
			x: [
				[-0.008, 0.055, 0.107],
				[-0.117, -0.086, 0.086],
				[0.117, -0.086, 0.078],
				[-0.086, 0.211, 0.078],
				[0.086, 0.211, 0.078],
				[-0.18, 0.305, 0.052],
				[0.18, 0.305, 0.052]
			],
			p: [
				[-0.133, 0.258, 0.108],
				[-0.148, -0.07, 0.102],
				[0.117, -0.07, 0.086],
				[0.195, 0.055, 0.086],
				[0.18, 0.195, 0.086],
				[-0.164, 0.43, 0.086],
				[0.07, 0.289, 0.078]
			],
			l: [
				[0.008, -0.289, 0.086],
				[0.008, -0.148, 0.086],
				[0.008, -0.008, 0.086],
				[0.008, 0.133, 0.086],
				[0.008, 0.273, 0.086]
			],
			o: [
				[0.102, -0.07, 0.086],
				[-0.133, -0.055, 0.086],
				[0.18, 0.055, 0.086],
				[-0.195, 0.086, 0.086],
				[0.164, 0.195, 0.086],
				[-0.148, 0.227, 0.086],
				[0.039, 0.289, 0.072]
			],
			r: [
				[-0.023, -0.055, 0.108],
				[-0.055, 0.117, 0.086],
				[-0.055, 0.258, 0.086],
				[0.133, -0.133, 0.039]
			],
			a: [
				[0.148, -0.055, 0.108],
				[0.148, 0.242, 0.108],
				[-0.117, -0.07, 0.086],
				[-0.195, 0.055, 0.086],
				[-0.18, 0.195, 0.086],
				[-0.07, 0.289, 0.078]
			],
			b: [
				[-0.133, -0.07, 0.108],
				[-0.148, 0.242, 0.102],
				[-0.164, -0.289, 0.086],
				[0.148, -0.055, 0.086],
				[0.195, 0.086, 0.086],
				[0.164, 0.227, 0.086],
				[0.008, 0.289, 0.07]
			]
		};
		// how far ink reaches from a letter's center at any tilt, so the walls keep all of it on the page
		const reachInk = () => {
			for (const L of letters)
				if (SHAPES[L.ch]) L.r = Math.max(...SHAPES[L.ch].map(([x, y, r]) => Math.hypot(x, y) + r));
		};
		reachInk();
		const font = getComputedStyle(word).fontFamily;
		document.fonts.load(`64px ${font}`).then(
			() => {
				if (signal.aborted) return;
				for (const ch of new Set(letters.map((L) => L.ch))) SHAPES[ch] ??= measureShape(ch, font);
				reachInk();
			},
			() => {}
		);
		function shapeDist(L: Letter, wx: number, wy: number) {
			const th = ((L.r0 + L.a) * Math.PI) / 180,
				c = Math.cos(th),
				s = Math.sin(th);
			const dx = wx - (L.cx + L.x),
				dy = wy - (L.cy + L.y),
				lx = c * dx + s * dy,
				ly = -s * dx + c * dy;
			let d = Infinity;
			for (const [x, y, r] of SHAPES[L.ch] || [[0, 0, 0.3]]) d = Math.min(d, Math.hypot(lx - x, ly - y) - r);
			return d;
		}

		const toEm = (e: MouseEvent): [number, number] => [(e.clientX - rect.left) / fs, (e.clientY - rect.top) / fs];
		function startDrag() {
			if (!pending) return;
			const L = pending.L;
			wake();
			drag = { L, ox: pointer.x - (L.cx + L.x), oy: pointer.y - (L.cy + L.y), sx: pending.sx, sy: pending.sy };
			flight = null;
			sinceFlight = 0;
			try {
				pending.el.setPointerCapture(pending.id);
			} catch {}
			word.classList.add('dragging');
			getSelection()?.removeAllRanges();
			dragged = true;
		}
		function hopWave(G: Letter) {
			for (const L of letters) {
				const s = Math.exp(-Math.abs(L.i - G.i) / P.hopReach);
				L.scv += P.hopPop * s;
				if (L !== G) L.va += P.hopWiggle * s * ((L.i - G.i) % 2 ? 1 : -1);
			}
			navigator.vibrate?.(12);
		}
		const end = (e?: PointerEvent) => {
			if (drag) {
				const speed = letters.reduce((s, L) => s + Math.hypot(L.vx, L.vy), 0) / n;
				if (speed > P.throwSpeed) {
					flight = { still: 0 };
					pull = 0;
				}
			}
			clearTimeout(holdTimer);
			drag = null;
			pending = null;
			word.classList.remove('dragging');
			if (!e || e.pointerType === 'touch') Object.assign(pointer, { on: false, touch: false, vx: 0, vy: 0 });
		};
		word.addEventListener(
			'mousedown',
			(e) => {
				if (spans.includes(e.target as HTMLSpanElement) && e.detail === 1) e.preventDefault();
			},
			{ signal }
		);
		word.addEventListener(
			'pointerdown',
			(e) => {
				dragged = false;
				const i = spans.indexOf(e.target as HTMLSpanElement);
				if (i < 0 || e.button !== 0) return;
				pending = {
					L: letters[i],
					el: spans[i],
					id: e.pointerId,
					sx: e.clientX,
					sy: e.clientY,
					touch: e.pointerType === 'touch'
				};
				pointer.cx = e.clientX;
				pointer.cy = e.clientY;
				[pointer.x, pointer.y] = toEm(e);
				if (pending.touch)
					holdTimer = setTimeout(() => {
						if (pending && !drag) {
							startDrag();
							hopWave(pending.L);
						}
					}, P.holdMs);
				else startDrag();
			},
			{ signal }
		);
		window.addEventListener(
			'pointerdown',
			(e) => {
				if (e.pointerType !== 'touch') return;
				rect = word.getBoundingClientRect();
				const [x, y] = toEm(e);
				Object.assign(pointer, {
					on: true,
					touch: true,
					x,
					y,
					px: x,
					py: y,
					vx: 0,
					vy: 0,
					t: e.timeStamp,
					cx: e.clientX,
					cy: e.clientY
				});
			},
			{ signal }
		);
		window.addEventListener(
			'pointermove',
			(e) => {
				const [x, y] = toEm(e),
					dt = (e.timeStamp - pointer.t) / 1000;
				if (pointer.on && dt > 0 && dt < 0.1) {
					const sp = Math.hypot(x - pointer.x, y - pointer.y) / dt,
						cap = sp > 20 ? 20 / sp : 1;
					pointer.vx += 0.5 * (((x - pointer.x) / dt) * cap - pointer.vx);
					pointer.vy += 0.5 * (((y - pointer.y) / dt) * cap - pointer.vy);
				} else {
					pointer.vx = pointer.vy = 0;
					pointer.px = x;
					pointer.py = y;
				}
				Object.assign(pointer, { x, y, t: e.timeStamp, cx: e.clientX, cy: e.clientY });
				if (e.pointerType !== 'touch') {
					pointer.on = true;
					pointer.touch = false;
				}
				if (pending?.touch && !drag && Math.hypot(e.clientX - pending.sx, e.clientY - pending.sy) > 8) {
					clearTimeout(holdTimer);
					pending = null;
				}
			},
			{ signal }
		);
		word.addEventListener(
			'touchmove',
			(e) => {
				if (drag) e.preventDefault();
			},
			{ passive: false, signal }
		);
		word.addEventListener(
			'contextmenu',
			(e) => {
				if (pending || drag) e.preventDefault();
			},
			{ signal }
		);
		word.addEventListener(
			'click',
			(e) => {
				if (dragged) {
					e.stopPropagation();
					e.preventDefault();
				}
				dragged = false;
			},
			{ capture: true, signal }
		);
		window.addEventListener('pointerup', end, { signal });
		window.addEventListener('pointercancel', end, { signal });
		window.addEventListener('blur', () => end(), { signal });
		document.documentElement.addEventListener(
			'pointerleave',
			(e) => {
				if (e.pointerType !== 'touch') Object.assign(pointer, { on: false, vx: 0, vy: 0 });
			},
			{ signal }
		);

		function nudge(elapsed: number) {
			const sp = Math.hypot(pointer.vx, pointer.vy);
			if (pointer.on && !drag && sp > 0.3) {
				const R = pointer.touch ? P.touchReach : P.reach,
					cap = Math.min(1, P.swipeMaxV / sp);
				const mvx = pointer.vx * cap,
					mvy = pointer.vy * cap,
					ux = pointer.vx / sp,
					uy = pointer.vy / sp;
				for (const L of letters) {
					let d = Infinity,
						hx = 0,
						hy = 0;
					for (let s = 0; s <= 8; s++) {
						const x = pointer.px + ((pointer.x - pointer.px) * s) / 8,
							y = pointer.py + ((pointer.y - pointer.py) * s) / 8;
						const dd = Math.max(0, shapeDist(L, x, y));
						if (dd < d) {
							d = dd;
							hx = x;
							hy = y;
						}
					}
					if (d >= R) continue;
					const end = L.i === 0 || L.i === n - 1 ? P.endSwipe : 1;
					const w = (1 - d / R) ** 2 * P.swipe * end * (1 - L.soak) * (1 - wordSoak);
					L.soak = Math.min(1, L.soak + (1 - d / R) * 0.35);
					wordSoak = Math.min(1, wordSoak + (1 - d / R) * P.wordSoak);
					const push = Math.max(0, P.swipeGain * sp * cap - (L.vx * ux + L.vy * uy)) * w;
					L.vx += push * ux;
					L.vy += push * uy;
					L.va += w * 90 * ((hx - L.cx - L.x) * mvy - (hy - L.cy - L.y) * mvx);
				}
			}
			const f = Math.exp(-elapsed * 3);
			for (const L of letters) L.soak *= f;
			wordSoak *= f;
			pointer.px = pointer.x;
			pointer.py = pointer.y;
			pointer.vx *= Math.exp(-elapsed * 25);
			pointer.vy *= Math.exp(-elapsed * 25);
		}

		let scrollLastY = scrollY,
			scrollV = 0,
			scrollVSettled = 0;
		function scrollFloat(elapsed: number) {
			const raw = (scrollY - scrollLastY) / fs / Math.max(elapsed, 1e-3);
			scrollLastY = scrollY;
			scrollV += (raw - scrollV) * (1 - Math.exp(-elapsed / P.scrollSmooth));
			scrollVSettled += (scrollV - scrollVSettled) * (1 - Math.exp(-elapsed / P.scrollSettle));
			const change = prefersReducedMotion.current ? 0 : scrollV - scrollVSettled,
				V = P.scrollMaxV;
			for (const L of letters) {
				const want = P.scrollMax * Math.tanh((change * L.floaty) / P.scrollSense);
				const k = (P.scrollCatch * (1.15 - 0.03 * L.i)) / L.floaty,
					c = 2 * P.scrollBounce * Math.sqrt(k);
				L.srv = V * Math.tanh((L.srv + (k * (want - L.sr) - c * L.srv) * elapsed) / V);
				L.sr += L.srv * elapsed;
				if (!Number.isFinite(L.sr + L.srv)) L.sr = L.srv = 0;
				L.stilt = prefersReducedMotion.current
					? 0
					: Math.max(-P.scrollTiltMax, Math.min(P.scrollTiltMax, P.scrollTilt * L.srv * L.tiltDir));
			}
		}

		function breathe(L: Letter, amp: number) {
			const s1 = Math.sin(t * L.w1 + L.p1) + 0.5 * Math.sin(t * L.w2 + L.p2);
			const s2 = Math.sin(t * L.w1 * 0.8 + L.p3) + 0.5 * Math.sin(t * L.w2 * 1.1 + L.p4);
			L.qx = L.cx + amp * P.floatX * s2;
			L.qy = L.cy + amp * P.floatY * s1;
			L.breathTilt = amp * P.floatA * s2;
		}
		function rest() {
			flight = null;
			pull = 1;
			sinceFlight = Infinity;
			dragMix = 0;
			cohere = 0;
			turn = 0;
			wordSoak = 0;
			const amp = prefersReducedMotion.current ? 0 : 1;
			for (const L of letters) {
				breathe(L, amp);
				Object.assign(L, {
					x: L.qx - L.cx,
					y: L.qy - L.cy,
					vx: 0,
					vy: 0,
					a: L.breathTilt,
					va: 0,
					target: L.breathTilt
				});
				Object.assign(L, { sc: 1, scv: 0, sr: 0, srv: 0, stilt: 0, soak: 0 });
			}
			scrollLastY = scrollY;
			scrollV = 0;
			scrollVSettled = 0;
		}

		function step(dt: number) {
			t += dt;
			const amp = prefersReducedMotion.current ? 0 : 1,
				G = drag ? drag.L : null;
			dragMix += ((drag ? 1 : 0) - dragMix) * (1 - Math.exp(-dt / 0.1));
			gone = offscreen && !drag ? gone + dt : 0;
			const missing = gone >= P.goneFor;
			if (wasMissing && !missing) {
				const top = Math.max(...letters.map((L) => Math.hypot(L.vx, L.vy))),
					k = Math.min(1, (P.home * P.homeReach) / P.damp / top);
				for (const L of letters) {
					L.vx *= k;
					L.vy *= k;
				}
			}
			wasMissing = missing;
			if (flight) {
				const speed = letters.reduce((s, L) => s + Math.hypot(L.vx, L.vy), 0) / n;
				flight.still = speed < P.stillSpeed ? flight.still + dt : 0;
				if (flight.still >= P.stillFor || missing) {
					flight = null;
					sinceFlight = 0;
				}
			}
			if (!flight) sinceFlight = missing ? Math.max(sinceFlight, P.pullEaseIn) : sinceFlight + dt;
			const ramp = Math.min(1, sinceFlight / P.pullEaseIn);
			pull = flight ? 0 : ramp * ramp * (3 - 2 * ramp);
			const free = 1 - dragMix,
				home = P.home * pull * (1 - (1 - P.homeWhileDragging) * dragMix);
			const solid = cohere * free + P.shapeWhileDragging * dragMix,
				ks = P.shape * solid,
				cs = P.shapeDamp * solid;
			const air = (flight ? P.dampFlight : P.damp) + (P.dampDragging - P.damp) * dragMix;

			let W = 0,
				cx = 0,
				cy = 0,
				qx0 = 0,
				qy0 = 0,
				vcx = 0,
				vcy = 0;
			for (const L of letters) {
				breathe(L, amp);
				L.w = L === G ? P.grabWeight : 1;
				W += L.w;
				cx += L.w * (L.cx + L.x);
				cy += L.w * (L.cy + L.y);
				qx0 += L.w * L.qx;
				qy0 += L.w * L.qy;
				vcx += L.w * L.vx;
				vcy += L.w * L.vy;
			}
			cx /= W;
			cy /= W;
			qx0 /= W;
			qy0 /= W;
			vcx /= W;
			vcy /= W;
			let sd = 0,
				sc = 0,
				I = 0,
				Lz = 0,
				away = 0;
			for (const L of letters) {
				const qx = L.qx - qx0,
					qy = L.qy - qy0,
					px = L.cx + L.x - cx,
					py = L.cy + L.y - cy;
				sd += L.w * (qx * px + qy * py);
				sc += L.w * (qx * py - qy * px);
				I += L.w * (px * px + py * py);
				Lz += L.w * (px * (L.vy - vcy) - py * (L.vx - vcx));
				away += Math.hypot(L.x, L.y) / n;
			}
			const th = Math.atan2(sc, sd),
				spin = I > 1e-9 ? Lz / I : 0,
				co = Math.cos(th),
				si = Math.sin(th);
			turn += ((th - turn + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
			const wantSolid = Math.min(1, Math.max(0, (away - P.cohereFrom) / P.cohereRange, Math.abs(turn) / P.cohereTurn));
			cohere += (wantSolid - cohere) * (1 - Math.exp(-dt / 0.2));
			const ax = G ? G.cx + G.x : cx,
				ay = G ? G.cy + G.y : cy,
				aqx = G ? G.qx : qx0,
				aqy = G ? G.qy : qy0;

			for (const L of letters) {
				const qx = L.qx - aqx,
					qy = L.qy - aqy,
					px = L.cx + L.x - cx,
					py = L.cy + L.y - cy;
				const gx = ax + co * qx - si * qy - (L.cx + L.x),
					gy = ay + si * qx + co * qy - (L.cy + L.y);
				const rvx = L.vx - (vcx - spin * py),
					rvy = L.vy - (vcy + spin * px);
				const hx = L.x - (L.qx - L.cx),
					hy = L.y - (L.qy - L.cy),
					hd = Math.hypot(hx, hy),
					cap = hd > P.homeReach && !missing ? P.homeReach / hd : 1;
				const airL = air + (P.dampNear * free * pull) / (1 + (hd / P.nearRange) ** 2);
				L.fx = ks * gx - cs * rvx - home * hx * cap - airL * L.vx;
				L.fy = ks * gy - cs * rvy - home * hy * cap - airL * L.vy;
			}
			const nk = P.neighbor * free,
				nc = P.neighborDamp * free,
				bk = P.bend * free,
				bc = P.bendDamp * free;
			for (let i = 0; i < n - 1; i++) {
				const A = letters[i],
					B = letters[i + 1];
				const fx = nk * (B.x - A.x) + nc * (B.vx - A.vx),
					fy = nk * (B.y - A.y) + nc * (B.vy - A.vy);
				A.fx += fx;
				A.fy += fy;
				B.fx -= fx;
				B.fy -= fy;
			}
			for (let i = 1; i < n - 1; i++) {
				const A = letters[i - 1],
					M = letters[i],
					B = letters[i + 1];
				const ex = bk * (A.x - 2 * M.x + B.x) + bc * (A.vx - 2 * M.vx + B.vx),
					ey = bk * (A.y - 2 * M.y + B.y) + bc * (A.vy - 2 * M.vy + B.vy);
				M.fx += (2 * ex) / 3;
				M.fy += (2 * ey) / 3;
				A.fx -= ex / 3;
				A.fy -= ey / 3;
				B.fx -= ex / 3;
				B.fy -= ey / 3;
			}
			const tr = (P.turnHome * turn + P.turnDamp * spin) * free * pull * cohere;
			if (tr)
				for (const L of letters) {
					L.fx += tr * (L.cy + L.y - cy);
					L.fy -= tr * (L.cx + L.x - cx);
				}

			for (const L of letters) {
				if (L === G && drag) {
					const px = Math.max(-rect.left / fs, Math.min((innerWidth - rect.left) / fs, pointer.x));
					const py = Math.max(-rect.top / fs, Math.min((innerHeight - rect.top) / fs, pointer.y));
					const clampTo = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
					const tx = clampTo(px - drag.ox, walls.x0 + L.r, walls.x1 - L.r) - L.cx;
					const ty = clampTo(py - drag.oy, walls.y0 + L.r, walls.y1 - L.r) - L.cy,
						w = P.grabFollow;
					L.vx += (w * w * (tx - L.x) - 2 * w * L.vx) * dt;
					L.vy += (w * w * (ty - L.y) - 2 * w * L.vy) * dt;
				} else {
					const fm = Math.hypot(L.fx, L.fy),
						k = fm > MAX_F ? MAX_F / fm : 1;
					L.vx += L.fx * k * dt;
					L.vy += L.fy * k * dt;
				}
				const vm = Math.hypot(L.vx, L.vy);
				if (vm > MAX_V) {
					L.vx *= MAX_V / vm;
					L.vy *= MAX_V / vm;
				}
				L.x += L.vx * dt;
				L.y += L.vy * dt;
				if (Math.abs(L.x) > MAX_OFF) {
					L.x = Math.sign(L.x) * MAX_OFF;
					L.vx = 0;
				}
				if (Math.abs(L.y) > MAX_OFF) {
					L.y = Math.sign(L.y) * MAX_OFF;
					L.vy = 0;
				}
				L.mx = L.x;
				L.my = L.y;
			}

			if (dragMix > 0.01) {
				const link = (A: Letter, B: Letter, rest: number, k: number) => {
					const wA = A === G ? 0 : 1,
						wB = B === G ? 0 : 1;
					if (!wA && !wB) return;
					const dx = B.cx + B.x - A.cx - A.x,
						dy = B.cy + B.y - A.cy - A.y,
						d = Math.hypot(dx, dy) || 1e-6;
					const c = ((d - rest) * k) / (wA + wB);
					A.x += ((wA * dx) / d) * c;
					A.y += ((wA * dy) / d) * c;
					B.x -= ((wB * dx) / d) * c;
					B.y -= ((wB * dy) / d) * c;
				};
				for (let it = 0; it < P.stringIters; it++) {
					for (let i = 0; i < n - 1; i++) link(letters[i], letters[i + 1], restLen[i], P.stringStiff * dragMix);
					for (let i = 0; i < n - 2; i++) link(letters[i], letters[i + 2], restLen2[i], P.stringBend * dragMix);
				}
				for (const L of letters)
					if (L !== G) {
						L.vx += (L.x - L.mx) / dt;
						L.vy += (L.y - L.my) / dt;
					}
			}

			for (const L of letters) {
				if (L === G || Math.hypot(L.x, L.y) < 0.1) continue;
				const X = L.cx + L.x,
					Y = L.cy + L.y,
					x0 = walls.x0 + L.r,
					x1 = walls.x1 - L.r,
					y0 = walls.y0 + L.r,
					y1 = walls.y1 - L.r;
				if (X < x0 || X > x1) {
					const side = X < x0 ? -1 : 1;
					L.x += (side < 0 ? x0 : x1) - X;
					if (L.vx * side > 0) L.vx *= -P.bounce;
				}
				if (Y < y0 || Y > y1) {
					const side = Y < y0 ? -1 : 1;
					L.y += (side < 0 ? y0 : y1) - Y;
					if (L.vy * side > 0) L.vy *= -P.bounce;
				}
			}

			const tilts = letters.map((L) => L.a),
				turnDeg = (turn * 180) / Math.PI;
			const lean = Math.max(-12, Math.min(12, -P.lean * vcx)) * free;
			const tk = P.tilt + (P.tiltDragging - P.tilt) * dragMix,
				tc = P.tiltDamp + (2 * 0.85 * Math.sqrt(P.tiltDragging) - P.tiltDamp) * dragMix;
			for (const L of letters) {
				let target = turnDeg;
				if (dragMix > 0.01) {
					const A = letters[Math.max(0, L.i - 1)],
						B = letters[Math.min(n - 1, L.i + 1)];
					const dir = ((Math.atan2(B.cy + B.y - A.cy - A.y, B.cx + B.x - A.cx - A.x) - restDir[L.i]) * 180) / Math.PI;
					target += wrapDeg(dir - turnDeg) * dragMix;
				}
				target += L.breathTilt + lean + L.stilt;
				const rate = L.target === undefined ? 0 : Math.max(-2000, Math.min(2000, wrapDeg(target - L.target) / dt));
				L.target = target;
				const nb = (L.i === 0 ? tilts[1] : L.i === n - 1 ? tilts[n - 2] : (tilts[L.i - 1] + tilts[L.i + 1]) / 2) - L.a;
				L.va = Math.max(-2000, Math.min(2000, L.va + (-tk * (L.a - target) - tc * (L.va - rate) + P.align * nb) * dt));
				L.a += L.va * dt;
				const size = G === L ? 1.08 : pending?.touch && pending.L === L ? 1.05 : 1;
				L.scv += (300 * (size - L.sc) - 16 * L.scv) * dt;
				L.sc += L.scv * dt;
				if (![L.x, L.y, L.vx, L.vy, L.a, L.va, L.sc].every(Number.isFinite))
					Object.assign(L, { x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, sc: 1, scv: 0 });
			}
			if (!Number.isFinite(turn)) turn = 0;
			if (Math.abs(turn) > Math.PI) {
				const k = Math.round(turn / (2 * Math.PI));
				turn -= k * 2 * Math.PI;
				for (const L of letters) L.a -= k * 360;
			}
		}

		function wake() {
			if (!(visible || drag || lifted)) scrollLastY = scrollY;
			startLoop();
		}
		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry.isIntersecting) wake();
				visible = entry.isIntersecting;
			},
			{ rootMargin: '50% 0px' }
		);
		observer.observe(word);
		function begin(elapsed: number) {
			if (!(visible || drag || lifted)) {
				scrollLastY = scrollY; // ignore scrolling while paused
				return false;
			}
			fs = parseFloat(getComputedStyle(word).fontSize);
			rect = word.getBoundingClientRect();
			offscreen = letters.every((L) => {
				const x = rect.left + (L.cx + L.x) * fs,
					y = rect.top + (L.cy + L.y) * fs;
				return x < -fs || x > innerWidth + fs || y < -fs || y > innerHeight + fs;
			});
			if (drag) {
				pointer.x = (pointer.cx - rect.left) / fs;
				pointer.y = (pointer.cy - rect.top) / fs;
				const edge = Math.min(100, innerHeight / 6),
					near = Math.max(0, edge - pointer.cy) - Math.max(0, pointer.cy - (innerHeight - edge));
				if (near && Math.hypot(pointer.cx - drag.sx, pointer.cy - drag.sy) > 40)
					scrollBy(0, -Math.sign(near) * 18 * (Math.min(Math.abs(near), edge) / edge) ** 2);
			}
			const a = document.documentElement.getBoundingClientRect();
			walls = {
				x0: (a.left - rect.left) / fs,
				x1: (a.right - rect.left) / fs,
				y0: (a.top - rect.top) / fs,
				y1: (a.bottom - rect.top) / fs
			};
			nudge(elapsed);
			scrollFloat(elapsed);
			return true;
		}
		function draw() {
			let off = 0;
			for (const L of letters) off = Math.max(off, Math.hypot(L.x - (L.qx - L.cx), L.y - (L.qy - L.cy)));
			lifted = Boolean(drag) || off > (lifted ? 0.15 : 0.25);
			for (const L of letters) {
				L.el.style.translate = `${L.x.toFixed(4)}em ${(L.y + L.sr).toFixed(4)}em`;
				L.el.style.rotate = `${(L.r0 + L.a).toFixed(3)}deg`;
				L.el.style.scale = L.sc.toFixed(4);
			}
		}

		const sim: Sim = {
			begin,
			step,
			end: draw,
			letters,
			get held() {
				return drag?.L ?? null;
			},
			get fs() {
				return fs;
			},
			get x0() {
				return rect.left + scrollX;
			},
			get y0() {
				return rect.top + scrollY;
			}
		};
		sims.add(sim);
		startLoop();
		const stopWatching = whenBack(() => {
			if (!drag) rest();
		});
		word.classList.add('is-alive');

		return () => {
			stop.abort();
			sims.delete(sim);
			stopWatching();
			observer.disconnect();
			clearTimeout(holdTimer);
			word.classList.remove('is-alive', 'dragging');
		};
	};
}

/** circles [x, y, radius] in em from the upright letter's center that cover its ink */
function measureShape(ch: string, font: string): number[][] {
	const S = 64,
		N = 96;
	const g = Object.assign(document.createElement('canvas'), { width: N, height: N }).getContext('2d', {
		willReadFrequently: true
	});
	if (!g) return [[0, 0, 0.3]];
	g.font = `${S}px ${font}`;
	g.textAlign = 'center';
	const m = g.measureText('x'),
		asc = m.fontBoundingBoxAscent;
	const base = (S - asc - m.fontBoundingBoxDescent) / 2 + asc - S / 2;
	g.fillText(ch, N / 2, N / 2 + base);
	const px = g.getImageData(0, 0, N, N).data,
		ink: [number, number][] = [],
		has = new Set<number>();
	const k = (x: number, y: number) => y * N + x;
	for (let i = 0; i < N * N; i++)
		if (px[i * 4 + 3] > 127) {
			ink.push([i % N, (i / N) | 0]);
			has.add(i);
		}
	if (!ink.length) return [[0, 0, 0.3]];
	const edge = ink.filter(([x, y]) => ![k(x + 1, y), k(x - 1, y), k(x, y + 1), k(x, y - 1)].every((j) => has.has(j)));
	const depth = ink.map(([x, y]) => Math.min(...edge.map(([ex, ey]) => Math.hypot(ex - x, ey - y))) + 0.5);
	let left = ink.map((_, i) => i);
	const circles: number[][] = [];
	while (left.length > ink.length * 0.04) {
		const b = left.reduce((b, i) => (depth[i] > depth[b] ? i : b)),
			[x, y] = ink[b],
			r = depth[b];
		circles.push([(x + 0.5 - N / 2) / S, (y + 0.5 - N / 2) / S, r / S].map((v) => +v.toFixed(3)));
		left = left.filter((i) => Math.hypot(ink[i][0] - x, ink[i][1] - y) > r * 1.6);
	}
	return circles;
}
