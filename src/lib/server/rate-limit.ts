// per server and in memory, so the counts are rough. loose enough for a classroom behind one school address
const hits = new Map<string, number[]>();

/** records a hit and says whether `key` is still under `limit` hits in the last `windowMs` */
export function allow(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
	const recent = (hits.get(key) ?? []).filter((at) => now - at < windowMs);
	const ok = recent.length < limit;
	if (ok) recent.push(now);
	hits.set(key, recent);
	if (hits.size > 50_000) for (const [k, times] of hits) if (!times.some((at) => now - at < 3600_000)) hits.delete(k);
	return ok;
}

const HOUR = 3600_000;
const MINUTE = 60_000;

/** which limit a request counts against, if any */
export function bucketOf(method: string, url: URL): { name: string; limit: number; windowMs: number } | null {
	const path = url.pathname;
	if (method === 'POST') {
		const rsvp = url.search.startsWith('?/rsvp') || url.search.startsWith('?/stickers');
		if (rsvp || path === '/signup' || path === '/educator-workshop')
			return { name: 'signup', limit: 50, windowMs: HOUR };
		if (path === '/client-errors') return { name: 'errors', limit: 30, windowMs: HOUR };
	}
	if (method === 'GET' && path.startsWith('/avatars/')) return { name: 'avatars', limit: 600, windowMs: MINUTE };
	if (method === 'GET' && (path === '/slack/directory' || /^\/projects\/[^/]+\/comments\/people$/.test(path))) {
		return { name: 'search', limit: 300, windowMs: MINUTE };
	}
	return null;
}
