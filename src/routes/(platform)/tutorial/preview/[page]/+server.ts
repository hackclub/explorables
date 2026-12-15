import { error } from '@sveltejs/kit';
import { PREVIEWS } from '#lib/tutorial/pizza.ts';
import type { RequestHandler } from './$types';

// the tutorial's pages, running in its previews: their own inline script and styles, and nothing else
export const GET: RequestHandler = ({ params }) => {
	if (!Object.hasOwn(PREVIEWS, params.page)) error(404, 'Not found.');
	return new Response(PREVIEWS[params.page as keyof typeof PREVIEWS], {
		headers: {
			'content-type': 'text/html; charset=utf-8',
			'content-security-policy':
				"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'self'; sandbox allow-scripts",
			'x-frame-options': 'SAMEORIGIN',
			'cache-control': 'public, max-age=3600'
		}
	});
};
