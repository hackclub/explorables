// Stick figures popping into existence: up from their feet with a little bounce (a spring: about 20% overshoot,
// settled in 0.6s), and shrinking away quickly when they go. Reduced motion: they just appear and disappear. Svelte
// transitions (in:popIn, out:popOut); the figure's CSS puts its transform origin at its feet.

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The spring's position (0 to about 1.2 and back to 1) after t of its seconds. */
export function spring(t: number, seconds: number) {
	const [w, z] = [18, 0.45];
	const wd = w * Math.sqrt(1 - z * z);
	const s = t * seconds;
	return 1 - Math.exp(-z * w * s) * (Math.cos(wd * s) + ((z * w) / wd) * Math.sin(wd * s));
}

export function popIn(_: Element, { delay = 0 }: { delay?: number } = {}) {
	if (reduceMotion()) return { duration: 0 };
	return { delay, duration: 600, css: (t: number) => `scale: ${spring(t, 0.6)}` };
}

export function popOut(_: Element) {
	if (reduceMotion()) return { duration: 0 };
	return { duration: 140, css: (t: number) => `scale: ${t * t}` };
}
