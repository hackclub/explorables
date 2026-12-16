// a path or full URL on this origin becomes an encoded path (so redirect() accepts it), anything else null
export function safeNextPath(value: unknown, siteOrigin: string): string | null {
	if (typeof value !== 'string' || /\p{Cc}/u.test(value)) return null;
	if (!value.startsWith('/') && !value.startsWith(siteOrigin)) return null;
	const site = new URL(siteOrigin);
	const url = URL.parse(value, site);
	if (url?.protocol !== site.protocol || url.host !== site.host || url.pathname.startsWith('//')) return null;
	return `${url.pathname}${url.search}${url.hash}`;
}
