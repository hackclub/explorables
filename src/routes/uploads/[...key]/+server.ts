import { error } from '@sveltejs/kit';
import { readLocalObject, sniffImage } from '#lib/server/storage.ts';
import type { RequestHandler } from './$types';

// only answers while uploads are stored locally (no R2 configured)
export const GET: RequestHandler = async ({ params }) => {
	const bytes = await readLocalObject(params.key);
	const type = bytes && sniffImage(bytes);
	if (!bytes || !type) error(404, 'Not found.');
	return new Response(new Uint8Array(bytes), {
		headers: { 'content-type': type, 'cache-control': 'public, max-age=3600' }
	});
};
