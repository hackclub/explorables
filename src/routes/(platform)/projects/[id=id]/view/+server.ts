import { randomBytes } from 'node:crypto';
import { error, json } from '@sveltejs/kit';
import { getProject, isAuthor } from '#lib/server/projects.ts';
import { REFRESH, refreshThreadSoon } from '#lib/server/thread-card.ts';
import { addViewSeconds, startView } from '#lib/server/views.ts';
import type { RequestHandler } from './$types';

const VISITOR_COOKIE = 'rh_visitor';

// the page posts {} when it opens and {view, seconds} while it stays visible
export const POST: RequestHandler = async ({ params, request, cookies, locals, url, getClientAddress }) => {
	const body = await request.json().catch(() => null);
	if (!body || typeof body !== 'object') error(400, 'Expected JSON.');

	let visitor = cookies.get(VISITOR_COOKIE);
	if (!visitor || !/^[\w-]{16,64}$/.test(visitor)) {
		visitor = randomBytes(16).toString('base64url');
		cookies.set(VISITOR_COOKIE, visitor, {
			path: '/',
			maxAge: 60 * 60 * 24 * 365,
			httpOnly: true,
			secure: url.protocol === 'https:',
			sameSite: 'lax'
		});
	}

	if (typeof body.view === 'string' && typeof body.seconds === 'number') {
		if (/^[0-9a-f-]{36}$/.test(body.view)) await addViewSeconds(body.view, visitor, body.seconds);
		return json({ ok: true });
	}

	const project = await getProject(params.id, null);
	if (!project?.approvedAt || isAuthor(project, locals.account?.id)) return json({ view: null });
	const view = await startView(project.id, visitor, locals.account?.id ?? null, getClientAddress());
	refreshThreadSoon(project.id, url.origin, REFRESH.view);
	return json({ view });
};
