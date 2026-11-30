import type { Picture } from '@sveltejs/enhanced-img';

// widths past a file's own are clamped to it, so the full-size file is always the largest candidate
const pictures = import.meta.glob<Picture>(
	[
		'../assets/images/stickers/explorables/{kite,pinwheel,flower}.png',
		'../assets/images/stickers/hack-club/*.webp',
		'!../assets/images/stickers/hack-club/*-rim.webp'
	],
	{ eager: true, import: 'default', query: { enhanced: true, w: '96;160;240;320;480;640;960;1280;1920;2560' } }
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
	cdPlayer: picture('hack-club/cd-player.webp'),
	enjoyHackClub: picture('hack-club/enjoy-hack-club.webp'),
	hackClubInside: picture('hack-club/hack-club-inside.webp'),
	hackToTheFuture: picture('hack-club/hack-to-the-future.webp'),
	house: picture('hack-club/house.webp'),
	japanese: picture('hack-club/japanese.webp'),
	ramen: picture('hack-club/ramen.webp'),
	stayDetermined: picture('hack-club/stay-determined.webp'),
	tamagotchi: picture('hack-club/tamagotchi.webp')
};
