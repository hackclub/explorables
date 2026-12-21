import { error } from '@sveltejs/kit';
import { avatarUrl } from '#lib/server/avatars.ts';
import { toAvatar } from '#lib/server/storage.ts';
import type { RequestHandler } from './$types';

// Slack's CDN is blocked on plenty of school networks, so the picture comes from here
const images = new Map<string, { bytes: ArrayBuffer; type: string }>();

async function fetchImage(url: string) {
	const cached = images.get(url);
	if (cached) return cached;
	if (!/^https?:\/\//.test(url)) return null;
	const response = await fetch(url, { signal: AbortSignal.timeout(5000) }).catch(() => null);
	const type = response?.headers.get('content-type') ?? '';
	if (!response?.ok || !type.startsWith('image/')) return null;
	const original = await response.arrayBuffer();
	const image = await toAvatar(original).then(
		(bytes) => ({ bytes, type: 'image/webp' }),
		() => ({ bytes: original, type })
	);
	if (images.size >= 1000) images.clear();
	images.set(url, image);
	return image;
}

export const GET: RequestHandler = async ({ params }) => {
	const id = params.id.toUpperCase();
	if (!/^[UW][A-Z0-9]{2,20}$/.test(id)) error(404, 'No such person.');
	const url = await avatarUrl(id);
	const image = url && (await fetchImage(url));
	if (!image) error(404, 'No picture.');
	return new Response(image.bytes, {
		headers: { 'content-type': image.type, 'cache-control': 'public, max-age=86400' }
	});
};
