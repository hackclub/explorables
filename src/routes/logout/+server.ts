import { redirect } from '@sveltejs/kit';
import { deleteSession, SESSION_COOKIE } from '#lib/server/sessions.ts';
import type { RequestHandler } from './$types';

// POST only (a form button), so a link or image can't log someone out.
export const POST: RequestHandler = async ({ cookies }) => {
	await deleteSession(cookies.get(SESSION_COOKIE));
	cookies.delete(SESSION_COOKIE, { path: '/' });
	redirect(303, '/');
};
