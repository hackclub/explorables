import { stickers } from './state.svelte.ts';

// Picking stickers up and sticking them down (Sticker.svelte registers each sticker here, StickerLayer.svelte each
// place they can be stuck).
//
// - Only the sticker itself counts, not its box: one listener for the whole page tests the picture's own pixels under
//   the pointer (the stickers let clicks through), so a press on a transparent corner reaches whatever is under it.
// - Pressing one lifts it off the page from the top down: a ripple runs from its top edge to its bottom edge, and
//   above it the sticker is up off the page (bigger, over a soft shadow) while below it, it's still stuck flat. Until
//   the ripple nearly reaches the bottom (a split second) it stays stuck where it is, however the pointer moves; then
//   it darts to the pointer and follows it, above everything.
// - Letting go sticks it down all at once, speeding up into the page (no bounce), onto whatever is under its middle:
//   one of the page's sticker layers with a shape (like the landing page's star, so a sticker on the star stays on the
//   star), or else the page itself. It stays there for as long as the site is open.
// - Let go before it's off the page (a quick click), it just settles back down where it was.
// Reduced motion: the same steps without the animation.

type Registered = {
	el: HTMLElement;
	img: HTMLImageElement;
	id: string;
	scope: string;
	src: string;
	holo: boolean | string;
	stuck: boolean;
};
type Layer = {
	el: HTMLElement;
	scope: string;
	name: string;
	/** For a layer on something: its shape (like the star), or an element's box (like the landing page's sections below
	 * the hero). A sticker dropped inside it goes on this layer. */
	zone?: () => Element | null | undefined;
	/** A shape lying over this layer right now (like the landing page's grown star over the page): its stickers can't be
	 * picked up through it. */
	under?: () => SVGGeometryElement | null | undefined;
};

const LIFT_MS = { mouse: 420, touch: 460 }; // the ripple, top to bottom (on touch it's also the hold that grabs)
const GO_AT = 0.82; // how far through the ripple it starts for the pointer (the ripple's last stretch is slow)
const CATCH_MS = 120; // gliding to the pointer
const DROP_MS = 90; // sticking down: speeding up into the page
const TOUCH_SLOP = 10; // a finger moving further than this before it's off the page is scrolling the page
const GROW = 0.07; // how much bigger it looks off the page

const registry = new Set<Registered>();
const layers = new Set<Layer>();
let installed = false;

/** Called by each Sticker; returns the function that forgets it. */
export function registerSticker(entry: Registered): () => void {
	registry.add(entry);
	loadAlpha(entry.img, entry.src);
	install();
	return () => registry.delete(entry);
}

/** Called by each StickerLayer; returns the function that forgets it. */
export function registerLayer(layer: Layer): () => void {
	layers.add(layer);
	return () => layers.delete(layer);
}

// --- Which sticker is under the pointer -----------------------------------------------------------------------------

// Each picture's transparency, small (up to 160px across), for testing points against its real outline.
const alphas = new Map<string, { w: number; h: number; data: Uint8ClampedArray } | null>();
function loadAlpha(img: HTMLImageElement, src: string) {
	if (alphas.has(src)) return;
	alphas.set(src, null);
	const read = () => {
		const scale = Math.min(1, 160 / Math.max(img.naturalWidth, img.naturalHeight));
		const w = Math.max(1, Math.round(img.naturalWidth * scale));
		const h = Math.max(1, Math.round(img.naturalHeight * scale));
		const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', {
			willReadFrequently: true
		});
		if (!g) return;
		g.drawImage(img, 0, 0, w, h);
		alphas.set(src, { w, h, data: g.getImageData(0, 0, w, h).data });
	};
	if (img.complete && img.naturalWidth) read();
	else img.addEventListener('load', read, { once: true });
}

/** A point in the window, in the sticker's own (untilted) box: its center is the box's center, turned back. */
function local(el: HTMLElement, x: number, y: number) {
	const box = el.getBoundingClientRect();
	const w = el.offsetWidth;
	const h = el.offsetHeight;
	const theta = (parseFloat(getComputedStyle(el).rotate) || 0) * (Math.PI / 180);
	const [cx, cy] = [box.left + box.width / 2, box.top + box.height / 2];
	const [c, s] = [Math.cos(theta), Math.sin(theta)];
	const [dx, dy] = [x - cx, y - cy];
	return { x: c * dx + s * dy + w / 2, y: -s * dx + c * dy + h / 2, w, h, theta, cx, cy };
}

/** Whether a sticker can be picked up now: showing, and not moving (sliding or dropping into place). Only its own
 * animations count, not its hover light's fade. */
function available(entry: Registered) {
	const { el } = entry;
	if (!el.isConnected || stickers.carrying === entry.id) return false;
	if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
	return !el.getAnimations().some((animation) => animation.playState === 'running');
}

function hit(entry: Registered, x: number, y: number) {
	const map = alphas.get(entry.src);
	const p = local(entry.el, x, y);
	if (p.x < 0 || p.y < 0 || p.x >= p.w || p.y >= p.h) return false;
	if (!map) return true; // (picture not read yet: its box counts)
	const i = Math.floor((p.y / p.h) * map.h) * map.w + Math.floor((p.x / p.w) * map.w);
	return map.data[i * 4 + 3] > 60;
}

/** Whether a point in the window is inside an SVG shape, as drawn (turned and scaled). (Tested by its geometry, since
 * browsers don't hit-test SVG drawn outside its own box, as the landing page's grown star is.) */
export function insideShape(shape: SVGGeometryElement, x: number, y: number) {
	const matrix = shape.getScreenCTM();
	return Boolean(matrix) && shape.isPointInFill(new DOMPoint(x, y).matrixTransform(matrix?.inverse()));
}

/** Whether a point in the window is inside a layer's zone: an SVG shape as drawn, or else anywhere from an element's
 * top down (the rest of the page, footer included). */
function insideZone(zone: Element, x: number, y: number) {
	if (zone instanceof SVGGeometryElement) return insideShape(zone, x, y);
	return y >= zone.getBoundingClientRect().top;
}

/** Whether something lies over the sticker's layer at the point. */
function underSomething(entry: Registered, x: number, y: number) {
	const layerEl = entry.el.closest('.sticker-layer');
	const shape = layerEl && [...layers].find((layer) => layer.el === layerEl)?.under?.();
	return Boolean(shape && insideShape(shape, x, y));
}

/** The sticker whose picture is showing at the point, if any: of those with ink there and nothing over their layer,
 * whichever is really in front (they're let in to the browser's own hit test for a moment). So a sticker partly under
 * something, like the landing page's grown star, can still be picked up by the part that shows, and the one on top
 * wins. */
function stickerAt(x: number, y: number) {
	const inked = [...registry].filter((entry) => available(entry) && hit(entry, x, y) && !underSomething(entry, x, y));
	if (!inked.length) return undefined;
	for (const entry of inked) entry.el.style.pointerEvents = 'auto';
	const front = document.elementFromPoint(x, y);
	for (const entry of inked) entry.el.style.pointerEvents = '';
	return inked.find((entry) => front && entry.el.contains(front));
}

/** Where a sticker let go at this point lands: the topmost showing layer whose zone is under it (a box's before a
 * shape's), or else the page's own layer (the one without a zone). */
function layerAt(scope: string, x: number, y: number) {
	const showing = [...layers]
		.filter((layer) => layer.scope === scope && layer.el.isConnected)
		.filter((layer) => layer.el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
		.sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? 1 : -1));
	// Boxes (like the page below the hero) first: they lie over shapes reaching into them (like the grown star, which
	// stays under the sections below).
	const inside = (shapes: boolean) =>
		showing.find((layer) => {
			const zone = layer.zone?.();
			return zone && zone instanceof SVGGeometryElement === shapes && insideZone(zone, x, y);
		});
	return inside(false) ?? inside(true) ?? showing.find((layer) => !layer.zone);
}

// --- The sticker in hand --------------------------------------------------------------------------------------------

type Point = { x: number; y: number };
type Hand = {
	entry: Registered;
	pointer: number;
	touch: boolean;
	start: Point; // where the press began
	at: Point; // where the pointer is
	phase: 'lifting' | 'carried' | 'leaving';
	t0: number; // when the current phase began
	liftT0: number; // when the ripple began
	from: Point; // the center when it started gliding to the pointer
	w: number;
	h: number;
	theta: number;
	center: Point; // in the window
	grab: Point; // the pointer's offset from the center at the press
	ripple: number; // the ripple's place, from 0 (above the top) to 1 (past the bottom)
	up: number; // how far off the page it is, 0 to 1 (eases to 0 as it's stuck down)
	stickAt: Point | null; // where it's being stuck down (null: back where it was)
	overlay: HTMLElement;
	canvas: HTMLCanvasElement;
	pad: number;
	frame: number;
	shine: Point; // where the hover light was on it at the press (0 to 1 across it)
};
let hand: Hand | null = null;
let hovered: Registered | null = null;

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t ** 3;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

function startPress(entry: Registered, event: PointerEvent) {
	const p = local(entry.el, event.clientX, event.clientY);
	const pad = Math.round(Math.max(p.w, p.h) * 0.25);

	// While it's being handled, the sticker is drawn by a canvas in the top layer, exactly over its spot.
	const overlay = document.createElement('div');
	overlay.className = 'sticker-hand';
	overlay.popover = 'manual';
	const canvas = document.createElement('canvas');
	overlay.append(canvas);
	document.body.append(overlay);
	const dpr = devicePixelRatio || 1;
	canvas.width = Math.round((p.w + 2 * pad) * dpr);
	canvas.height = Math.round((p.h + 2 * pad) * dpr);
	Object.assign(overlay.style, { width: `${p.w + 2 * pad}px`, height: `${p.h + 2 * pad}px` });
	overlay.showPopover();

	const at = { x: event.clientX, y: event.clientY };
	hand = {
		entry,
		pointer: event.pointerId,
		touch: event.pointerType === 'touch',
		start: at,
		at,
		phase: 'lifting',
		t0: performance.now(),
		liftT0: performance.now(),
		from: { x: p.cx, y: p.cy },
		w: p.w,
		h: p.h,
		theta: p.theta,
		center: { x: p.cx, y: p.cy },
		grab: { x: at.x - p.cx, y: at.y - p.cy },
		ripple: 0,
		up: 1,
		stickAt: null,
		overlay,
		canvas,
		pad,
		frame: 0,
		shine: { x: p.x / p.w, y: p.y / p.h }
	};
	stickers.carrying = entry.id;
	tick(hand);
}

/** One frame of the sticker in hand: the ripple, then the glide and follow, then sticking down. */
function tick(h: Hand) {
	const now = performance.now();
	const instant = reducedMotion();
	const t = (ms: number) => (instant ? 1 : Math.min(1, (now - h.t0) / ms));
	const lifted = instant ? 1 : Math.min(1, (now - h.liftT0) / (h.touch ? LIFT_MS.touch : LIFT_MS.mouse));
	if (h.phase !== 'leaving') h.ripple = easeInOut(lifted);
	if (h.phase === 'lifting') {
		// Nearly off the page, it heads for the pointer (as the ripple finishes), so it never hangs in place.
		if (lifted >= GO_AT) {
			h.phase = 'carried';
			h.t0 = now;
			h.from = h.center;
			document.documentElement.classList.add('sticker-grabbing');
		}
	}
	if (h.phase === 'carried') {
		// Glides from its spot to the pointer, then sticks to it. (Kept inside the window, so it can't be put down
		// somewhere off the page.)
		const target = {
			x: Math.min(Math.max(h.at.x - h.grab.x, 0), document.documentElement.clientWidth),
			y: Math.min(Math.max(h.at.y - h.grab.y, 0), document.documentElement.clientHeight)
		};
		const k = easeOut(t(CATCH_MS));
		h.center = { x: h.from.x + (target.x - h.from.x) * k, y: h.from.y + (target.y - h.from.y) * k };
		// Carried near the top or bottom of the window, the page scrolls, faster the closer it is, so a sticker can be
		// taken anywhere on the page. (Not until it has been moved: one picked up near an edge stays put.)
		const edge = Math.min(100, innerHeight / 6);
		const near = Math.max(0, edge - h.at.y) - Math.max(0, h.at.y - (innerHeight - edge));
		const moved = Math.hypot(h.at.x - h.start.x, h.at.y - h.start.y) > 40;
		if (near && moved) scrollBy(0, -Math.sign(near) * 18 * (Math.min(Math.abs(near), edge) / edge) ** 2);
	}
	if (h.phase === 'leaving') {
		h.up = 1 - easeIn(t(DROP_MS));
		if (h.up <= 0) return finish(h);
	}
	place(h);
	draw(h);
	h.frame = requestAnimationFrame(() => tick(h));
}

function place(h: Hand) {
	Object.assign(h.overlay.style, {
		left: `${h.center.x}px`,
		top: `${h.center.y}px`,
		transform: `translate(-50%, -50%) rotate(${h.theta}rad)`
	});
}

function letGo() {
	if (!hand || hand.phase === 'leaving') return;
	const h = hand;
	document.documentElement.classList.remove('sticker-grabbing');
	// Let go before it was off the page: it settles back where it was. Otherwise it's stuck down where it is.
	h.stickAt = h.phase === 'carried' ? h.center : null;
	h.phase = 'leaving';
	h.t0 = performance.now();
}

/** Done with it: if it was put down somewhere, it joins the layer under it there; then the canvas goes away once the
 * page shows the sticker again (two frames later), so nothing flickers. */
function finish(h: Hand) {
	cancelAnimationFrame(h.frame);
	if (h.stickAt) stick(h, h.stickAt);
	stickers.carrying = null;
	if (hand === h) hand = null;
	requestAnimationFrame(() => requestAnimationFrame(() => h.overlay.remove()));
}

function stick(h: Hand, at: Point) {
	const layer = layerAt(h.entry.scope, at.x, at.y);
	if (!layer) return;
	// Design pixels (--u): measured, so the sticker keeps its place in the design as the window resizes.
	const probe = document.createElement('span');
	probe.style.cssText = 'position: absolute; visibility: hidden; width: calc(1000 * var(--u, 1px))';
	layer.el.append(probe);
	const u = probe.offsetWidth / 1000 || 1;
	probe.remove();
	const box = layer.el.getBoundingClientRect();
	const { img, id, scope, src, holo } = h.entry;
	stickers.order += 1;
	stickers.stuck[id] = {
		id,
		scope,
		layer: layer.name,
		src,
		holo,
		naturalWidth: img.naturalWidth,
		naturalHeight: img.naturalHeight,
		x: (at.x - box.left) / u,
		y: (at.y - box.top) / u,
		w: h.w / u,
		h: h.h / u,
		rotate: (h.theta * 180) / Math.PI,
		order: stickers.order
	};
	stickers.peeled[id] = true;
}

// --- Drawing it -----------------------------------------------------------------------------------------------------

// Scratch canvases for the sticker and its shadow, made once and reused frame to frame.
let scratch: [HTMLCanvasElement, HTMLCanvasElement] | null = null;

/**
 * The sticker as thin horizontal strips, each scaled around the sticker's center by how far off the page it is there:
 * strips the ripple has passed are up (bigger), strips it hasn't reached are flat, and the ones it's passing are on the
 * way up, catching a soft light. The strips that are up cast a shadow, down the screen.
 */
function draw(h: Hand) {
	const g = h.canvas.getContext('2d');
	const img = h.entry.img;
	if (!g || !img.naturalWidth) return;
	scratch ??= [document.createElement('canvas'), document.createElement('canvas')];
	const [face, shade] = scratch;
	const dpr = devicePixelRatio || 1;
	const { w, h: ht, pad } = h;
	for (const c of [face, shade]) {
		c.width = h.canvas.width;
		c.height = h.canvas.height;
	}
	const f = face.getContext('2d');
	const s = shade.getContext('2d');
	if (!f || !s) return;
	f.setTransform(dpr, 0, 0, dpr, pad * dpr, pad * dpr);
	s.setTransform(dpr, 0, 0, dpr, pad * dpr, pad * dpr);

	const band = 0.45 * ht; // the ripple's width
	const front = -band / 2 + h.ripple * (ht + band); // its middle, from above the top to below the bottom
	const strips = Math.max(24, Math.round(ht / 2));
	const step = ht / strips;
	const [cx, cy] = [w / 2, ht / 2];
	// Each strip: its place in the picture (0 to 1 down it) and where it's drawn.
	const placed: { from: number; dx: number; dy: number; dw: number; dh: number; upHere: number }[] = [];
	for (let i = 0; i < strips; i++) {
		const y0 = i * step;
		const t = Math.min(Math.max((front - (y0 + step / 2)) / band + 0.5, 0), 1); // 0 not reached, 1 passed
		const upHere = t * t * (3 - 2 * t);
		const scale = 1 + GROW * h.up * upHere;
		const [dx, dy] = [cx - (w / 2) * scale, cy + (y0 - cy) * scale];
		const [dw, dh] = [w * scale, step * scale + 0.75]; // (a hair taller, so no seams show between strips)
		placed.push({ from: y0 / ht, dx, dy, dw, dh, upHere });
	}
	/** Draws a picture (the sticker, or a mask the sticker's size) strip by strip, as the sticker is drawn. */
	const stripwise = (
		c: CanvasRenderingContext2D,
		picture: CanvasImageSource & { naturalWidth: number; naturalHeight: number },
		shadow = false
	) => {
		const [sw, sh] = [picture.naturalWidth, picture.naturalHeight];
		for (const { from, dx, dy, dw, dh, upHere } of placed) {
			if (shadow) {
				if (upHere <= 0.02) continue;
				c.globalAlpha = upHere * h.up;
			}
			c.drawImage(picture, 0, from * sh, sw, (step / ht) * sh, dx, dy, dw, dh);
		}
	};
	stripwise(f, img);
	stripwise(s, img, true);
	// The light on the ripple as it passes.
	if (h.phase !== 'leaving' && h.ripple > 0 && h.ripple < 1) {
		const light = f.createLinearGradient(0, front - band / 2, 0, front + band / 2);
		light.addColorStop(0, 'rgb(255 255 255 / 0)');
		light.addColorStop(0.5, 'rgb(255 255 255 / 0.22)');
		light.addColorStop(1, 'rgb(255 255 255 / 0)');
		f.globalCompositeOperation = 'source-atop';
		f.fillStyle = light;
		f.fillRect(-pad, front - band / 2, w + 2 * pad, band);
		f.globalCompositeOperation = 'source-over';
	}

	shine(h, f, w, ht, pad, dpr, stripwise);

	g.setTransform(1, 0, 0, 1, 0, 0);
	g.clearRect(0, 0, h.canvas.width, h.canvas.height);
	// The shadow, from the strips that are up, pointing down the screen whatever the sticker's tilt. (Drawn far off the
	// canvas with the shadow offset back onto it, so only the shadow lands.)
	const size = Math.max(w, ht);
	const far = 4 * h.canvas.width;
	const drop = 0.035 * size * dpr;
	g.shadowColor = 'rgb(0 0 0 / 0.3)';
	g.shadowBlur = 0.06 * size * dpr;
	g.shadowOffsetX = far + Math.sin(h.theta) * drop;
	g.shadowOffsetY = Math.cos(h.theta) * drop;
	g.drawImage(shade, -far, 0);
	g.shadowColor = 'transparent';
	g.drawImage(face, 0, 0);
}

/**
 * The hover light (stickers-shared.css), carried along: it starts where it was on the sticker when it was picked up,
 * and slides across it as it's moved about, the way light catches it (half a sticker's width of light for each
 * sticker's width moved). A holographic one's band of color comes too, only where it's shiny (all of it, or its holo
 * mask).
 */
const masks = new Map<string, HTMLImageElement>();
let glow: HTMLCanvasElement | undefined;
function shine(
	h: Hand,
	f: CanvasRenderingContext2D,
	w: number,
	ht: number,
	pad: number,
	dpr: number,
	stripwise: (c: CanvasRenderingContext2D, picture: HTMLImageElement) => void
) {
	if (h.phase === 'leaving') return;
	const { holo, img } = h.entry;
	const x = h.shine.x + (0.5 * (h.at.x - h.start.x)) / w;
	const y = h.shine.y + (0.5 * (h.at.y - h.start.y)) / ht;
	glow ??= document.createElement('canvas');
	const canvas = glow;
	const g = canvas.getContext('2d');
	if (!g) return;
	// One light: a soft spot (alpha, and reach as a share of the diagonal), maybe the band, cut to `mask`, blended in.
	const layer = (mask: HTMLImageElement, spot: number, reach: number, band: number, op: GlobalCompositeOperation) => {
		canvas.width = f.canvas.width;
		canvas.height = f.canvas.height;
		// (Over the sticker as it's drawn, off the page and so a little bigger, around its middle.)
		const grown = 1 + GROW * h.up;
		g.setTransform(dpr, 0, 0, dpr, pad * dpr, pad * dpr);
		g.translate(w / 2, ht / 2);
		g.scale(grown, grown);
		g.translate(-w / 2, -ht / 2);
		const light = g.createRadialGradient(x * w, y * ht, 0, x * w, y * ht, reach * Math.hypot(w, ht));
		light.addColorStop(0, `rgb(255 255 255 / ${spot})`);
		light.addColorStop(1, 'rgb(255 255 255 / 0)');
		g.fillStyle = light;
		g.fillRect(0, 0, w, ht);
		if (band) {
			// A 112deg stripe in a gradient three stickers wide, slid along by the light's place.
			const [dx, dy] = [Math.sin((112 * Math.PI) / 180), -Math.cos((112 * Math.PI) / 180)];
			const length = 3 * w * Math.abs(dx) + ht * Math.abs(dy);
			const cx = -2 * w * (0.765 - x / 2) + 1.5 * w;
			const stripe = g.createLinearGradient(
				cx - (dx * length) / 2,
				ht / 2 - (dy * length) / 2,
				cx + (dx * length) / 2,
				ht / 2 + (dy * length) / 2
			);
			stripe.addColorStop(0.38, 'rgb(255 160 225 / 0)');
			stripe.addColorStop(0.44, `rgb(255 160 225 / ${band})`);
			stripe.addColorStop(0.5, `rgb(150 225 255 / ${band})`);
			stripe.addColorStop(0.56, `rgb(255 245 160 / ${band})`);
			stripe.addColorStop(0.62, 'rgb(255 245 160 / 0)');
			g.fillStyle = stripe;
			g.fillRect(0, 0, w, ht);
		}
		g.globalCompositeOperation = 'destination-in';
		g.setTransform(dpr, 0, 0, dpr, pad * dpr, pad * dpr);
		stripwise(g, mask);
		f.save();
		f.setTransform(1, 0, 0, 1, 0, 0);
		f.globalCompositeOperation = op;
		f.drawImage(canvas, 0, 0);
		f.restore();
	};
	if (holo === true) layer(img, 0.45, 0.4, 0.6, 'overlay');
	else layer(img, 0.35, 0.45, 0, 'soft-light');
	if (typeof holo === 'string') {
		const mask = masks.get(holo) ?? Object.assign(new Image(), { src: holo });
		masks.set(holo, mask);
		if (mask.complete && mask.naturalWidth) layer(mask, 0.6, 0.35, 0.85, 'overlay');
	}
}

// --- Listening ------------------------------------------------------------------------------------------------------

function install() {
	if (installed || typeof window === 'undefined') return;
	installed = true;
	const html = document.documentElement;
	let swallowClick = false;

	addEventListener(
		'pointerdown',
		(event) => {
			if (hand || !event.isPrimary || event.button !== 0) return;
			const entry = stickerAt(event.clientX, event.clientY);
			if (!entry) return;
			// The press is the sticker's: nothing under it reacts (no click, no text selection, no focus). A touch still
			// scrolls the page if it moves before the sticker is off the page.
			event.stopPropagation();
			if (event.pointerType !== 'touch') event.preventDefault();
			swallowClick = true;
			hovered?.el.classList.remove('is-hovered');
			hovered = null;
			html.classList.remove('sticker-hover'); // (or the grab cursor could outlive the sticker it was for)
			startPress(entry, event);
		},
		{ capture: true }
	);
	addEventListener(
		'click',
		(event) => {
			if (!swallowClick) return;
			swallowClick = false;
			event.preventDefault();
			event.stopPropagation();
		},
		{ capture: true }
	);
	addEventListener(
		'pointermove',
		(event) => {
			if (hand && event.pointerId === hand.pointer) {
				hand.at = { x: event.clientX, y: event.clientY };
				const moved = Math.hypot(hand.at.x - hand.start.x, hand.at.y - hand.start.y);
				if (hand.touch && hand.phase === 'lifting' && moved > TOUCH_SLOP) letGo(); // a finger scrolling the page
				return;
			}
			if (event.pointerType === 'touch' || hand) return;
			// Hovering: the grab cursor and a soft light, only over the sticker's own picture.
			const entry = stickerAt(event.clientX, event.clientY) ?? null;
			if (entry !== hovered) {
				hovered?.el.classList.remove('is-hovered');
				entry?.el.classList.add('is-hovered');
				hovered = entry;
				html.classList.toggle('sticker-hover', Boolean(entry));
			}
			if (entry) {
				const p = local(entry.el, event.clientX, event.clientY);
				entry.el.style.setProperty('--shine-x', `${(100 * p.x) / p.w}%`);
				entry.el.style.setProperty('--shine-y', `${(100 * p.y) / p.h}%`);
			}
		},
		{ capture: true }
	);
	const up = (event: PointerEvent) => {
		if (hand && event.pointerId === hand.pointer) letGo();
		// The click that ends a press comes right after this (if it comes at all: not when the pointer was let go
		// somewhere else), so only that one is swallowed, never a later one.
		if (swallowClick) setTimeout(() => (swallowClick = false));
	};
	addEventListener('pointerup', up, { capture: true });
	addEventListener('pointercancel', up, { capture: true });
	// Once it's off the page, a finger moving it mustn't scroll the page (needs a listener that isn't passive).
	addEventListener('touchmove', (event) => hand?.phase === 'carried' && event.preventDefault(), { passive: false });
	addEventListener('contextmenu', (event) => hand && event.preventDefault(), { capture: true });
}
