export const HEART_PATH =
	'M12 21s-7.5-4.6-10-9.2C.3 8.4 2.4 4 6.4 4c2.3 0 3.9 1.3 5.6 3.2C13.7 5.3 15.3 4 17.6 4c4 0 6.1 4.4 4.4 7.8C19.5 16.4 12 21 12 21z';
export const STAR_PATH = 'M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z';

/** particles flying up and out from a point; distances and sizes are scaled from the landing's 1920-wide frame */
export function burst(count: number, scale = 1) {
	return Array.from({ length: count }, (_, k) => {
		const angle = ((-90 + (Math.random() - 0.5) * 150) * Math.PI) / 180;
		const distance = (70 + Math.random() * 120) * scale;
		return {
			k,
			dx: Math.cos(angle) * distance,
			dy: Math.sin(angle) * distance,
			spin: (Math.random() - 0.5) * 90,
			size: (18 + Math.random() * 22) * scale,
			delay: Math.random() * 70,
			time: 800 + Math.random() * 400
		};
	});
}
