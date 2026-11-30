import { redirect } from '@sveltejs/kit';
import { authCookies } from '#lib/server/cookies.ts';
import { deleteSession } from '#lib/server/sessions.ts';
import type { RequestHandler } from './$types';

// post only, so a link or image can't log someone out
export const POST: RequestHandler = async ({ url, cookies }) => {
	const { session, secure } = authCookies(url);
	await deleteSession(cookies.get(session));
	cookies.delete(session, { path: '/', secure });
	redirect(303, '/');
};
