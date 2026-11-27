import type { RequestHandler } from './$types';

// Health check: the server is up and answering. (hooks.server.ts lets it through from any host.)
export const GET: RequestHandler = () => new Response('ok', { headers: { 'cache-control': 'no-store' } });
