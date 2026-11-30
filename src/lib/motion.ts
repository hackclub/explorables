import type { Spring } from 'svelte/motion';

// A hidden tab draws no frames, so motion that moves a frame at a time (springs, the floating word's physics) would
// pick up where it stopped when the tab comes back, playing out long after it should have settled. Instead, coming
// back after more than a moment away, everything goes straight to where it was heading.

/** Calls `settle` when the tab shows again after more than a moment hidden. Returns the function that stops watching. */
export function whenBack(settle: () => void): () => void {
	let hiddenAt = 0;
	const onChange = () => {
		if (document.hidden) hiddenAt = performance.now();
		else if (performance.now() - hiddenAt > 100) settle();
	};
	document.addEventListener('visibilitychange', onChange);
	return () => document.removeEventListener('visibilitychange', onChange);
}

/** Springs jump to their targets when the tab comes back (see above). Returns the function that stops watching. */
export const settleWhenHidden = (...springs: Spring<number>[]) =>
	whenBack(() => {
		for (const spring of springs) spring.set(spring.target, { instant: true });
	});
