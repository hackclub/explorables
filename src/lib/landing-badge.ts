export const STAR_PATH =
	'M 217.1 769.1 L 286.2 850.8 L 392.9 843.6 L 416.1 948 L 514 991.3 L 486 1094.6 L 552.5 1178.4 L 479.7 1256.8 L 499.7 1361.9 L 398.8 1397.5 L 367.6 1499.9 L 261.8 1484.5 L 186.6 1560.6 L 100 1497.9 L -1.9 1530.3 L -49.5 1434.5 L -154.8 1415.9 L -152.3 1308.9 L -237 1243.5 L -185.1 1149.9 L -229.6 1052.7 L -140.2 993.9 L -134.4 887.1 L -28 876.7 L 26.8 784.8 L 125.9 825 Z';
export const STAR_CORNERS = [...STAR_PATH.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => ({ x: +x, y: +y }));
export const STAR_CENTER = { x: 153.8, y: 1163 };
// one slice per point, each small enough for firefox to composite the grown star's animation on the gpu
export const STAR_SLICES = (() => {
	const radius = STAR_CORNERS.map(({ x, y }) => Math.hypot(x - STAR_CENTER.x, y - STAR_CENTER.y));
	const middle = (Math.max(...radius) + Math.min(...radius)) / 2;
	const inner = STAR_CORNERS.flatMap((_, i) => (radius[i] < middle ? [i] : []));
	// the center turned about a corner, so slices overlap their neighbors and no seam shows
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
		for (let i = from; ; i = (i + 1) % STAR_CORNERS.length) {
			points.push(STAR_CORNERS[i]);
			if (i === to) break;
		}
		points.push(past(STAR_CORNERS[to], -0.06), past(STAR_CORNERS[from], 0.06));
		return `M ${points.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L ')} Z`;
	});
})();
export const ARC_PATH = 'M 139 1547 A 355 355 0 1 1 139 837 A 355 355 0 1 1 139 1547';
