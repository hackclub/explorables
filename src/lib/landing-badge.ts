// The landing page's stickers badge, shared by the page and its link preview (routes/og-image).
// The star: 13 points around (153.8, 1163) in frame pixels, inner radius 0.85 of the outer.
export const STAR_PATH =
	'M 217.1 769.1 L 286.2 850.8 L 392.9 843.6 L 416.1 948 L 514 991.3 L 486 1094.6 L 552.5 1178.4 L 479.7 1256.8 L 499.7 1361.9 L 398.8 1397.5 L 367.6 1499.9 L 261.8 1484.5 L 186.6 1560.6 L 100 1497.9 L -1.9 1530.3 L -49.5 1434.5 L -154.8 1415.9 L -152.3 1308.9 L -237 1243.5 L -185.1 1149.9 L -229.6 1052.7 L -140.2 993.9 L -134.4 887.1 L -28 876.7 L 26.8 784.8 L 125.9 825 Z';
// The star again, in 13 slices, one point each, cut along the lines from its center out through its inner corners. Each
// slice reaches a little past its cuts (turned 0.06 radians about the corner), into its neighbors, so no hairline shows
// between them. The page draws each slice as its own small picture: Firefox can only hand an animation to the graphics
// card when the moving thing isn't much bigger than the window, and the grown star is several windows big; a slice
// isn't. (+page.svelte, landing.css.)
export const STAR_CENTER = { x: 153.8, y: 1163 };
export const STAR_SLICES = (() => {
	const corners = [...STAR_PATH.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => ({ x: +x, y: +y }));
	const radius = corners.map(({ x, y }) => Math.hypot(x - STAR_CENTER.x, y - STAR_CENTER.y));
	const middle = (Math.max(...radius) + Math.min(...radius)) / 2;
	const inner = corners.flatMap((_, i) => (radius[i] < middle ? [i] : []));
	// The center, turned about a corner (toward the next slice, or back toward the last).
	const past = (corner: { x: number; y: number }, angle: number) => {
		const dx = STAR_CENTER.x - corner.x;
		const dy = STAR_CENTER.y - corner.y;
		const cos = Math.cos(angle);
		const sin = Math.sin(angle);
		return { x: corner.x + dx * cos - dy * sin, y: corner.y + dx * sin + dy * cos };
	};
	return inner.map((from, k) => {
		const to = inner[(k + 1) % inner.length];
		const points = [];
		for (let i = from; ; i = (i + 1) % corners.length) {
			points.push(corners[i]);
			if (i === to) break;
		}
		points.push(past(corners[to], -0.06), past(corners[from], 0.06));
		return `M ${points.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L ')} Z`;
	});
})();
// The curved words' circle: from its bottom, clockwise; the words are centered 21.3deg past the top (startOffset
// 55.92%), sitting on the outside.
export const ARC_PATH = 'M 139 1547 A 355 355 0 1 1 139 837 A 355 355 0 1 1 139 1547';
