// accepts a link pasted from the address bar: any lab, anything after the id, a query or hash, http or no scheme
type ProjectLink = { url: string; lab: string; id: string };

const HOST = 'studio.code.org';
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
	// url.port is empty for the scheme's default port
	if (url.username || url.password || url.port || url.hostname !== HOST) return null;

	const [projects, lab, id] = url.pathname.split('/').filter(Boolean);
	if (projects !== 'projects' || !SEGMENT.test(lab ?? '') || !SEGMENT.test(id ?? '')) return null;

	return { url: `https://${HOST}/projects/${lab}/${id}`, lab, id };
}
