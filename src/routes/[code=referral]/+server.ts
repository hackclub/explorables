import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

// 302 since browsers cache a 301 and a code may later become a page
export const GET: RequestHandler = ({ params, url }) => {
	const query = new URLSearchParams(url.search);
	query.set('ref', params.code.toLowerCase());
	redirect(302, `/?${query}`);
};
