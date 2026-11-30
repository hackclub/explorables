// width changes only: mobile browser bars change the height while scrolling
export function keepPlaceOnResize(): () => void {
	const root = document.documentElement;
	const before = root.style.overflowAnchor;
	root.style.overflowAnchor = 'none'; // browser scroll anchoring would fight the restore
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
		// the resize's own scroll events arrive late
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
