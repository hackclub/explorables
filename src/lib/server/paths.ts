/** Only same-site paths (a full URL on this site becomes its path), so ?next= and origin can't send someone to
 * another site after logging in. */
export function safeNextPath(value: unknown, siteOrigin: string): string | null {
	let path = typeof value === 'string' ? value : '';
	if (path.startsWith(siteOrigin)) {
		try {
			const url = new URL(path);
			path = url.pathname + url.search;
		} catch {
			return null;
		}
	}
	return path.startsWith('/') && !path.startsWith('//') && !path.includes('\\') ? path : null;
}
