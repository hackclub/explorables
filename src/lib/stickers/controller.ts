import type { Picture } from '@sveltejs/enhanced-img';
import { prefersReducedMotion } from 'svelte/motion';
import { stickers } from './state.svelte.ts';

type Registered = {
	el: HTMLElement;
	img: HTMLImageElement;
	id: string;
	scope: string;
	src: Picture;
	sizes: string;
	holo?: boolean | string;
};
export type Layer = {
	el: HTMLElement;
	scope: string;
	name: string;
	/** where a dropped sticker joins this layer: an svg shape, or an element's box and everything below it */
	zone?: () => Element | null | undefined;
	/** a shape over this layer that its stickers can't be picked up through */
	under?: () => SVGGeometryElement | null | undefined;
};

const LIFT_MS = { mouse: 420, touch: 460 };
const GO_AT = 0.82; // ripple progress at which it heads for the pointer
const CATCH_MS = 120;
const DROP_MS = 90;
const TOUCH_SLOP = 10;
const GROW = 0.07;

const registry = new Set<Registered>();
const layers = new Set<Layer>();
let installed = false;

export function registerSticker(entry: Registered): () => void {
	const { el, img, src } = entry;
	// load fires again when the browser picks another candidate
	const loaded = () => {
		el.style.setProperty('--sticker-image', `url("${img.currentSrc}")`);
		readAlpha(img, src);
	};
	if (img.complete && img.naturalWidth) loaded();
	img.addEventListener('load', loaded);
	registry.add(entry);
	install();
	return () => {
		registry.delete(entry);
		img.removeEventListener('load', loaded);
	};
}

export function registerLayer(layer: Layer): () => void {
	layers.add(layer);
	return () => layers.delete(layer);
}

const alphas = new WeakMap<HTMLImageElement, { w: number; h: number; data: Uint8ClampedArray }>();
// from the file's size, since naturalWidth follows sizes and is 1px for a hidden sticker
function readAlpha(img: HTMLImageElement, src: Picture) {
	const scale = Math.min(1, 160 / Math.max(src.img.w, src.img.h));
	const w = Math.max(1, Math.round(src.img.w * scale));
	const h = Math.max(1, Math.round(src.img.h * scale));
	const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', {
		willReadFrequently: true
	});
	if (!g) return;
	g.drawImage(img, 0, 0, w, h);
	alphas.set(img, { w, h, data: g.getImageData(0, 0, w, h).data });
}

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

// ios safari before 17.4 has no checkVisibility
function shown(el: Element) {
	if (typeof el.checkVisibility === 'function')
		return el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
	if (getComputedStyle(el).visibility === 'hidden') return false;
	for (let node: Element | null = el; node; node = node.parentElement) {
		const style = getComputedStyle(node);
		if (style.display === 'none' || style.opacity === '0') return false;
	}
	return true;
}

function available(entry: Registered) {
	const { el } = entry;
	if (!el.isConnected || stickers.carrying === entry.id) return false;
	if (!shown(el)) return false;
	return !el.getAnimations().some((animation) => animation.playState === 'running'); // not its pseudo-elements' hover fade
}

function hit(entry: Registered, x: number, y: number) {
	const map = alphas.get(entry.img);
	const p = local(entry.el, x, y);
	if (p.x < 0 || p.y < 0 || p.x >= p.w || p.y >= p.h) return false;
	if (!map) return true;
	const i = Math.floor((p.y / p.h) * map.h) * map.w + Math.floor((p.x / p.w) * map.w);
	return map.data[i * 4 + 3] > 60;
}

/** tested by geometry, since browsers don't hit-test svg painted outside its own box */
export function insideShape(shape: SVGGeometryElement, x: number, y: number) {
	const matrix = shape.getScreenCTM();
	return Boolean(matrix) && shape.isPointInFill(new DOMPoint(x, y).matrixTransform(matrix?.inverse()));
}

function insideZone(zone: Element, x: number, y: number) {
	if (zone instanceof SVGGeometryElement) return insideShape(zone, x, y);
	return y >= zone.getBoundingClientRect().top;
}

function underSomething(entry: Registered, x: number, y: number) {
	const layerEl = entry.el.closest('.sticker-layer');
	const shape = layerEl && [...layers].find((layer) => layer.el === layerEl)?.under?.();
	return Boolean(shape && insideShape(shape, x, y));
}

function stickerAt(x: number, y: number) {
	const inked = [...registry].filter((entry) => available(entry) && hit(entry, x, y) && !underSomething(entry, x, y));
	if (!inked.length) return undefined;
	// hit-testable for a moment, so elementFromPoint finds whichever is in front
	for (const entry of inked) entry.el.style.pointerEvents = 'auto';
	const front = document.elementFromPoint(x, y);
	for (const entry of inked) entry.el.style.pointerEvents = '';
	return inked.find((entry) => front && entry.el.contains(front));
}

function layerAt(scope: string, x: number, y: number) {
	const showing = [...layers]
		.filter((layer) => layer.scope === scope && layer.el.isConnected)
		.filter((layer) => shown(layer.el))
		.sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? 1 : -1));
	// boxes first, since they lie over the shapes reaching into them
	const inside = (shapes: boolean) =>
		showing.find((layer) => {
			const zone = layer.zone?.();
			return zone && zone instanceof SVGGeometryElement === shapes && insideZone(zone, x, y);
		});
	return inside(false) ?? inside(true) ?? showing.find((layer) => !layer.zone);
}

type Point = { x: number; y: number };
type Hand = {
	entry: Registered;
	pointer: number;
	touch: boolean;
	start: Point;
	at: Point;
	phase: 'lifting' | 'carried' | 'leaving';
	t0: number;
	liftT0: number;
	from: Point;
	w: number;
	h: number;
	theta: number;
	center: Point;
	grab: Point;
	ripple: number; // 0 above the top to 1 past the bottom
	up: number; // 0 flat to 1 off the page
	stickAt: Point | null; // null puts it back where it was
	overlay: HTMLElement;
	canvas: HTMLCanvasElement;
	pad: number;
	frame: number;
	shine: Point; // hover light position at the press, 0 to 1 across
	art?: HTMLCanvasElement;
};
let hand: Hand | null = null;
let hovered: Registered | null = null;

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t ** 3;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

function startPress(entry: Registered, event: PointerEvent) {
	const p = local(entry.el, event.clientX, event.clientY);
	const pad = Math.round(Math.max(p.w, p.h) * 0.25);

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
	// ios safari before 17 has no popover, so the overlay's z-index covers for the top layer
	if (typeof overlay.showPopover === 'function') overlay.showPopover();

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

function tick(h: Hand) {
	const now = performance.now();
	const instant = prefersReducedMotion.current;
	const t = (ms: number) => (instant ? 1 : Math.min(1, (now - h.t0) / ms));
	const lifted = instant ? 1 : Math.min(1, (now - h.liftT0) / (h.touch ? LIFT_MS.touch : LIFT_MS.mouse));
	if (h.phase !== 'leaving') h.ripple = easeInOut(lifted);
	if (h.phase === 'lifting') {
		if (lifted >= GO_AT) {
			h.phase = 'carried';
			h.t0 = now;
			h.from = h.center;
			document.documentElement.classList.add('sticker-grabbing');
		}
	}
	if (h.phase === 'carried') {
		const target = {
			x: Math.min(Math.max(h.at.x - h.grab.x, 0), document.documentElement.clientWidth),
			y: Math.min(Math.max(h.at.y - h.grab.y, 0), document.documentElement.clientHeight)
		};
		const k = easeOut(t(CATCH_MS));
		h.center = { x: h.from.x + (target.x - h.from.x) * k, y: h.from.y + (target.y - h.from.y) * k };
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
	h.stickAt = h.phase === 'carried' ? h.center : null;
	h.phase = 'leaving';
	h.t0 = performance.now();
}

function finish(h: Hand) {
	cancelAnimationFrame(h.frame);
	if (h.stickAt) stick(h, h.stickAt);
	stickers.carrying = null;
	if (hand === h) hand = null;
	// once the page has drawn the sticker again, so nothing flickers
	requestAnimationFrame(() => requestAnimationFrame(() => h.overlay.remove()));
}

function stick(h: Hand, at: Point) {
	const layer = layerAt(h.entry.scope, at.x, at.y);
	if (!layer) return;
	// in design pixels (--u), so stuck stickers scale with the page
	const probe = document.createElement('span');
	probe.style.cssText = 'position: absolute; visibility: hidden; width: calc(1000 * var(--u, 1px))';
	layer.el.append(probe);
	const u = probe.offsetWidth / 1000 || 1;
	probe.remove();
	const box = layer.el.getBoundingClientRect();
	const { id, scope, src, sizes, holo } = h.entry;
	stickers.order += 1;
	stickers.stuck[id] = {
		id,
		scope,
		layer: layer.name,
		src,
		sizes,
		holo,
		x: (at.x - box.left) / u,
		y: (at.y - box.top) / u,
		w: h.w / u,
		h: h.h / u,
		rotate: (h.theta * 180) / Math.PI,
		order: stickers.order
	};
	stickers.peeled[id] = true;
}

type Drawable = HTMLImageElement | HTMLCanvasElement;
const pixels = (picture: Drawable) =>
	picture instanceof HTMLImageElement ? [picture.naturalWidth, picture.naturalHeight] : [picture.width, picture.height];

// chrome reads a srcset image's drawImage source rect in file pixels, not naturalWidth ones
function raster(img: HTMLImageElement, w: number, h: number) {
	const scale = (devicePixelRatio || 1) * (1 + GROW);
	const canvas = Object.assign(document.createElement('canvas'), {
		width: Math.ceil(w * scale),
		height: Math.ceil(h * scale)
	});
	canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
	return canvas;
}

let scratch: [HTMLCanvasElement, HTMLCanvasElement] | null = null;

function draw(h: Hand) {
	const g = h.canvas.getContext('2d');
	if (!g || !h.entry.img.naturalWidth) return;
	h.art ??= raster(h.entry.img, h.w, h.h);
	const img = h.art;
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

	const band = 0.45 * ht;
	const front = -band / 2 + h.ripple * (ht + band);
	const strips = Math.max(24, Math.round(ht / 2));
	const step = ht / strips;
	const [cx, cy] = [w / 2, ht / 2];
	const placed: { from: number; dx: number; dy: number; dw: number; dh: number; upHere: number }[] = [];
	for (let i = 0; i < strips; i++) {
		const y0 = i * step;
		const t = Math.min(Math.max((front - (y0 + step / 2)) / band + 0.5, 0), 1);
		const upHere = t * t * (3 - 2 * t);
		const scale = 1 + GROW * h.up * upHere;
		const [dx, dy] = [cx - (w / 2) * scale, cy + (y0 - cy) * scale];
		const [dw, dh] = [w * scale, step * scale + 0.75]; // overlapping strips hide seams
		placed.push({ from: y0 / ht, dx, dy, dw, dh, upHere });
	}
	const stripwise = (c: CanvasRenderingContext2D, picture: Drawable, shadow?: boolean) => {
		const [sw, sh] = pixels(picture);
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

	shine(h, f, stripwise);

	g.setTransform(1, 0, 0, 1, 0, 0);
	g.clearRect(0, 0, h.canvas.width, h.canvas.height);
	const size = Math.max(w, ht);
	const far = 4 * h.canvas.width;
	const drop = 0.035 * size * dpr;
	g.shadowColor = 'rgb(0 0 0 / 0.3)';
	g.shadowBlur = 0.06 * size * dpr;
	g.shadowOffsetX = far + Math.sin(h.theta) * drop; // drawn off the canvas so only the shadow lands
	g.shadowOffsetY = Math.cos(h.theta) * drop;
	g.drawImage(shade, -far, 0);
	g.shadowColor = 'transparent';
	g.drawImage(face, 0, 0);
}

const masks = new Map<string, HTMLImageElement>();
let glow: HTMLCanvasElement | undefined;
function shine(
	h: Hand,
	f: CanvasRenderingContext2D,
	stripwise: (c: CanvasRenderingContext2D, picture: Drawable) => void
) {
	if (h.phase === 'leaving' || !h.art) return;
	const { holo } = h.entry;
	const img = h.art;
	const { w, h: ht, pad } = h;
	const dpr = devicePixelRatio || 1;
	const x = h.shine.x + (0.5 * (h.at.x - h.start.x)) / w;
	const y = h.shine.y + (0.5 * (h.at.y - h.start.y)) / ht;
	glow ??= document.createElement('canvas');
	const canvas = glow;
	const g = canvas.getContext('2d');
	if (!g) return;
	const layer = (mask: Drawable, spot: number, reach: number, band: number, op: GlobalCompositeOperation) => {
		canvas.width = f.canvas.width;
		canvas.height = f.canvas.height;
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

function install() {
	if (installed) return;
	installed = true;
	const html = document.documentElement;
	let swallowClick = false;
	let hoverAt: Point | null = null;
	const hover = () => {
		const at = hoverAt;
		hoverAt = null;
		if (!at || hand) return;
		const entry = stickerAt(at.x, at.y) ?? null;
		if (entry !== hovered) {
			hovered?.el.classList.remove('is-hovered');
			entry?.el.classList.add('is-hovered');
			hovered = entry;
			html.classList.toggle('sticker-hover', Boolean(entry));
		}
		if (entry) {
			const p = local(entry.el, at.x, at.y);
			entry.el.style.setProperty('--shine-x', `${(100 * p.x) / p.w}%`);
			entry.el.style.setProperty('--shine-y', `${(100 * p.y) / p.h}%`);
		}
	};

	addEventListener(
		'pointerdown',
		(event) => {
			if (hand || !event.isPrimary || event.button !== 0) return;
			const entry = stickerAt(event.clientX, event.clientY);
			if (!entry) return;
			event.stopPropagation();
			if (event.pointerType !== 'touch') event.preventDefault();
			swallowClick = true;
			hovered?.el.classList.remove('is-hovered');
			hovered = null;
			html.classList.remove('sticker-hover');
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
				if (hand.touch && hand.phase === 'lifting' && moved > TOUCH_SLOP) letGo();
				return;
			}
			if (event.pointerType === 'touch' || hand) return;
			if (!hoverAt) requestAnimationFrame(hover);
			hoverAt = { x: event.clientX, y: event.clientY };
		},
		{ capture: true }
	);
	const up = (event: PointerEvent) => {
		if (hand && event.pointerId === hand.pointer) letGo();
		// the press's click, if any, fires before this timeout
		if (swallowClick) setTimeout(() => (swallowClick = false));
	};
	addEventListener('pointerup', up, { capture: true });
	addEventListener('pointercancel', up, { capture: true });
	addEventListener('touchmove', (event) => hand?.phase === 'carried' && event.preventDefault(), { passive: false });
	addEventListener('contextmenu', (event) => hand && event.preventDefault(), { capture: true });
}
