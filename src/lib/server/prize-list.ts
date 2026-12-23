import type { Picture } from '@sveltejs/enhanced-img';

const PICTURES = import.meta.glob<Picture>(
	['/src/lib/assets/images/below/prize-*.{png,webp}', '/src/lib/assets/images/prizes/*.webp'],
	{ eager: true, import: 'default', query: { enhanced: true, w: '160;240;360;480', format: 'avif;webp' } }
);
const picture = (name: string) => {
	const found = Object.entries(PICTURES).find(([path]) => path.replace(/^.*\/(prize-)?|\.\w+$/g, '') === name);
	if (!found) throw new Error(`no prize picture named ${name}`);
	return found[1];
};
export type Prize = {
	slug: string;
	name: string;
	description: string;
	tokens: number;
	/** null shows `glyph` on a plain tile */
	image: Picture | null;
	glyph?: string;
	/** asks which one before claiming, and keeps the answer on the claim */
	sizes?: readonly string[];
	/** shown first, whatever the sort */
	pinned?: boolean;
	/** each size's measurements in inches, in the order of `columns` */
	sizeChart?: { columns: readonly string[]; inches: Record<string, readonly number[]> };
};

export const SHIRT = 'tshirt';
/** ships made before the end of Dec 28 anywhere on Earth (UTC-12) get the shirt free once approved */
export const SHIRT_DEADLINE = new Date('2026-12-29T12:00:00Z');

// 1 token is about $25-40
export const PRIZES: Prize[] = [
	{
		slug: SHIRT,
		name: 'Explorables t-shirt',
		description: 'Free if you shipped an approved project by December 28. Costs 1 token otherwise!',
		tokens: 1,
		image: picture('tshirt'),
		sizes: ['S', 'M', 'L', 'XL', '2XL'],
		pinned: true,
		sizeChart: {
			columns: ['Length', 'Shoulder', 'Chest', 'Sleeve length'],
			inches: {
				S: [24.41, 22.44, 24.02, 9.84],
				M: [25.2, 23.23, 24.8, 10.24],
				L: [25.98, 24.02, 25.59, 10.63],
				XL: [26.77, 24.8, 26.38, 11.02],
				'2XL': [27.56, 25.59, 27.17, 11.42]
			}
		}
	},
	{
		slug: 'magazine',
		name: 'Hack Club magazine',
		description: 'A copy of the 2025 Hack Club magazine. (Michael Reeves not included.)',
		tokens: 1,
		image: picture('magazine')
	},
	{
		slug: 'thermal-printer',
		name: 'Mini thermal printer',
		description: 'Print little pictures, stickers, and notes. No ink needed!',
		tokens: 1,
		image: picture('cat-printer')
	},
	{
		slug: 'cardputer',
		name: 'M5Stack Cardputer-ADV',
		description: 'A card-sized mini programmable computer with a keyboard',
		tokens: 1,
		image: picture('cardputer')
	},
	{ slug: 'stylophone', name: 'Stylophone S-1', description: '', tokens: 1, image: picture('stylophone') },
	{ slug: 'pinecil', name: 'Pinecil', description: '', tokens: 1, image: picture('pinecil') },
	{ slug: 'charmera', name: 'Kodak Charmera', description: '', tokens: 1, image: picture('charmera') },
	{ slug: 'otamatone', name: 'Otamatone', description: '', tokens: 1, image: picture('otamatone') },
	{ slug: 'pinetime', name: 'PineTime Smartwatch', description: '', tokens: 1, image: picture('pinetime') },
	{ slug: 'useless-box', name: 'Useless box', description: '', tokens: 1, image: picture('useless-box') },
	{ slug: 'esp32', name: 'ESP32 kit', description: '', tokens: 1, image: picture('esp32') },
	{ slug: 'domain', name: 'Domain name for two years', description: '', tokens: 1, image: null, glyph: '.com' },
	{
		slug: 'raspberry-pi-2gb',
		name: 'Raspberry Pi 5 (2GB)',
		description: '',
		tokens: 2,
		image: picture('raspberry-pi')
	},
	{
		slug: 'ltt-screwdriver',
		name: 'LTT Precision Screwdriver Kit',
		description: '',
		tokens: 2,
		image: picture('ltt-screwdriver')
	},
	{
		slug: 'anker-powerbank',
		name: 'Anker Zolo power bank',
		description: '',
		tokens: 2,
		image: picture('anker-powerbank')
	},
	{ slug: 'wacom', name: 'Wacom Intuos S', description: '', tokens: 2, image: picture('wacom') }
];
