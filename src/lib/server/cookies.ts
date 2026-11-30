// __Host- keeps other *.hackclub.com sites from planting them, but needs Secure, which Safari rejects on http://localhost
export function authCookies(url: URL) {
	const secure = url.protocol === 'https:';
	const prefix = secure ? '__Host-' : '';
	return { session: `${prefix}rh_session`, login: `${prefix}rh_login`, secure };
}
