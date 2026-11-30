import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const message = url.searchParams.get('message');
	if (message === 'access_denied') return;
	if (message === 'invalid_state') error(400, 'Login expired.');
	error(400, 'Login failed.');
};
