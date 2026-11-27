// An AI Makerspace (CodeAI studio) project link, normalized to https://studio.code.org/projects/<lab>/<id>.
//
// Lenient on purpose: students paste whatever is in their address bar. Any lab, any id shape, and anything after the
// id (/edit, /view, /remix...) are accepted, along with a query string, hash, trailing slash, and a missing or http:
// scheme. The host must be a known studio host. parseProjectLink returns null for anything else.
export type ProjectLink = { url: string; lab: string; id: string };

const HOSTS = new Set(['studio.code.org']);
const CANONICAL_HOST = 'studio.code.org';
const SEGMENT = /^[A-Za-z0-9_-]{1,100}$/;

export function parseProjectLink(input: string | null | undefined): ProjectLink | null {
	let raw = (input ?? '').trim();
	if (!raw) return null;
	if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`;

	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		return null;
	}
	if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
	// No credentials, no port other than the scheme's own (URL drops a default port), and a known host.
	if (url.username || url.password || url.port || !HOSTS.has(url.hostname.toLowerCase())) return null;

	// Raw path segments, not decoded: "web%20lab" stays invalid.
	const [projects, lab, id] = url.pathname.split('/').filter(Boolean);
	if (projects !== 'projects' || !SEGMENT.test(lab ?? '') || !SEGMENT.test(id ?? '')) return null;

	return { url: `https://${CANONICAL_HOST}/projects/${lab}/${id}`, lab, id };
}
