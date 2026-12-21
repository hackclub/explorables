type Here = Readonly<Pick<URL, 'href' | 'pathname' | 'search'>>;

/** the same query with some params changed (null removes one), here or at another path */
export function linkWith(url: Here, params: Record<string, string | null>, pathname: string = url.pathname) {
	const link = new URL(url.href);
	link.pathname = pathname;
	for (const [key, value] of Object.entries(params)) {
		if (value === null) link.searchParams.delete(key);
		else link.searchParams.set(key, value);
	}
	return `${link.pathname}${link.search}`;
}

/** posts to a form action without losing the query */
export const actionWith = (url: Pick<Here, 'search'>, name: string) => `${url.search ? `${url.search}&` : '?'}/${name}`;
