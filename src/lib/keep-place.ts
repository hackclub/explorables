// Keeps what's in the middle of the window in place while the window resizes. The page scales with the window's width
// (design pixels), so on a resize everything above moves by a different amount and the browser's own scroll position
// (and its scroll anchoring) lands somewhere else. Instead: whenever the page is scrolled, note where the middle of the
// window is within the section there (as a fraction of the section's height, which scales with it); after a resize,
// scroll so that the same point is in the middle again. Only a change of width counts: the page doesn't scale with the
// height, and on phones the height changes all the time while scrolling (the browser's bars hiding and showing), where
// scrolling back would fight the reader's own scrolling.

export function keepPlaceOnResize(): () => void {
	const root = document.documentElement;
	const before = root.style.overflowAnchor;
	root.style.overflowAnchor = 'none'; // (ours instead of the browser's: the two would fight)
	let place: { section: Element; at: number } | null = null;
	let resizing = 0;
	let width = innerWidth;

	const middle = () => innerHeight / 2;
	function note() {
		if (resizing) return;
		const hit = document.elementFromPoint(innerWidth / 2, middle());
		const section = hit?.closest('.landing, .below-section') ?? null;
		if (!section) return;
		const box = section.getBoundingClientRect();
		if (box.height) place = { section, at: (middle() - box.top) / box.height };
	}
	function restore() {
		if (innerWidth === width) return;
		width = innerWidth;
		if (place?.section.isConnected) {
			const box = place.section.getBoundingClientRect();
			const off = box.top + place.at * box.height - middle();
			if (Math.abs(off) > 0.5) scrollBy({ top: off, behavior: 'instant' });
		}
		// (Scroll events come a frame later, so ours is already ignored by then.) The resize's own scrolling settles a moment
		// later; only then is a scroll the reader's again.
		clearTimeout(resizing);
		resizing = window.setTimeout(() => {
			resizing = 0;
			note();
		}, 150);
	}
	let frame = 0;
	const onScroll = () => {
		if (frame) return;
		frame = requestAnimationFrame(() => {
			frame = 0;
			note();
		});
	};
	note();
	addEventListener('scroll', onScroll, { passive: true });
	addEventListener('resize', restore);
	return () => {
		removeEventListener('scroll', onScroll);
		removeEventListener('resize', restore);
		cancelAnimationFrame(frame);
		clearTimeout(resizing);
		root.style.overflowAnchor = before;
	};
}
