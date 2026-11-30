import type { Spring } from 'svelte/motion';

/** calls `settle` on return to the tab, since hidden tabs get no animation frames to finish motion in */
export function whenBack(settle: () => void): () => void {
	let hiddenAt = 0;
	const onChange = () => {
		if (document.hidden) hiddenAt = performance.now();
		else if (performance.now() - hiddenAt > 100) settle();
	};
	document.addEventListener('visibilitychange', onChange);
	return () => document.removeEventListener('visibilitychange', onChange);
}

export const settleWhenHidden = (...springs: Spring<number>[]) =>
	whenBack(() => {
		for (const spring of springs) spring.set(spring.target, { instant: true });
	});
