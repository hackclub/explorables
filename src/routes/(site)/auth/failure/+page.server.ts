import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// Where a login that didn't work ends up (/auth/callback sends ?message=). Cancelling on Hack Club Auth is fine (200);
// anything else is a 400 with a way to try again (+error.svelte).
export const load: PageServerLoad = ({ url }) => {
	const message = url.searchParams.get('message');
	if (message === 'access_denied') return { problem: 'cancelled' as const };
	if (message === 'invalid_state' || message === 'csrf_detected') error(400, 'Login expired.', { problem: 'expired' });
	error(400, 'Login failed.', { problem: 'failed' });
};
