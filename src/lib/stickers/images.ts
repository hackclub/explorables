import type { Picture } from '@sveltejs/enhanced-img';

// widths past a file's own are clamped to it, so the full-size file is always the largest candidate
const pictures = import.meta.glob<Picture>(
	['../assets/images/stickers/explorables/{kite,pinwheel,flower}.png', '../assets/images/stickers/hack-club/*.png'],
	{ eager: true, import: 'default', query: { enhanced: true, w: '96;160;240;360;480;720;960', format: 'avif;webp' } }
);

const picture = (path: string) => {
	const found = pictures[`../assets/images/stickers/${path}`];
	if (!found) throw new Error(`no sticker image at ${path}`);
	return found;
};

export const STICKER_IMAGES = {
	kite: picture('explorables/kite.png'),
	pinwheel: picture('explorables/pinwheel.png'),
	flower: picture('explorables/flower.png'),
	cdPlayer: picture('hack-club/cd-player.png'),
	enjoyHackClub: picture('hack-club/enjoy-hack-club.png'),
	hackClubInside: picture('hack-club/hack-club-inside.png'),
	hackToTheFuture: picture('hack-club/hack-to-the-future.png'),
	house: picture('hack-club/house.png'),
	japanese: picture('hack-club/japanese.png'),
	ramen: picture('hack-club/ramen.png'),
	stayDetermined: picture('hack-club/stay-determined.png'),
	tamagotchi: picture('hack-club/tamagotchi.png')
};
