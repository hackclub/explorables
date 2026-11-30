import { prefersReducedMotion } from 'svelte/motion';

// damped spring (natural frequency 18 rad/s, damping ratio 0.45): about 20% overshoot
function spring(t: number, seconds: number) {
	const [w, z] = [18, 0.45];
	const wd = w * Math.sqrt(1 - z * z);
	const s = t * seconds;
	return 1 - Math.exp(-z * w * s) * (Math.cos(wd * s) + ((z * w) / wd) * Math.sin(wd * s));
}

export function popIn(_: Element, { delay = 0 }: { delay?: number } = {}) {
	if (prefersReducedMotion.current) return { duration: 0 };
	return { delay, duration: 600, css: (t: number) => `scale: ${spring(t, 0.6)}` };
}

export function popOut(_: Element) {
	if (prefersReducedMotion.current) return { duration: 0 };
	return { duration: 140, css: (t: number) => `scale: ${t * t}` };
}
