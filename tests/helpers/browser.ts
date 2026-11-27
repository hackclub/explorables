import { parseHTML } from 'linkedom';

// A tiny no-JavaScript browser for the integration tests: plain HTTP requests to the built app, a cookie jar, no
// automatic redirects (so tests can check each one), and the page's HTML parsed for CSS-selector checks.

export const PORTS = { app: 4501, bare: 4502, hca: 4503 };
export const APP = `http://localhost:${PORTS.app}`;
export const BARE = `http://localhost:${PORTS.bare}`;

export class Page {
	readonly status: number;
	readonly headers: Headers;
	readonly body: Uint8Array;
	readonly url: URL;
	#document: Document | null = null;

	constructor(response: Response, body: Uint8Array, url: URL) {
		this.status = response.status;
		this.headers = response.headers;
		this.body = body;
		this.url = url;
	}

	get text() {
		return new TextDecoder().decode(this.body);
	}

	/** Where a redirect goes: a path for this site, else the full URL. */
	get location(): string | null {
		const location = this.headers.get('location');
		if (!location) return null;
		const target = new URL(location, this.url);
		return target.origin === this.url.origin ? target.pathname + target.search : target.href;
	}

	get document(): Document {
		this.#document ??= parseHTML(this.text).document as unknown as Document;
		return this.#document;
	}

	all(selector: string): Element[] {
		return [...this.document.querySelectorAll(selector)];
	}

	/** The trimmed text of every element matching `selector` (whitespace collapsed). */
	texts(selector: string): string[] {
		return this.all(selector).map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim());
	}
}

export class Browser {
	readonly cookies = new Map<string, string>();
	constructor(readonly base = APP) {}

	async request(
		path: string,
		{
			method = 'GET',
			form,
			headers = {}
		}: { method?: string; form?: Record<string, string>; headers?: Record<string, string> } = {}
	): Promise<Page> {
		const url = new URL(path, this.base);
		// A browser asks for HTML (SvelteKit answers a form post that doesn't with JSON, for use:enhance).
		const init: RequestInit & { headers: Record<string, string> } = {
			method,
			redirect: 'manual',
			headers: { accept: 'text/html,application/xhtml+xml,*/*;q=0.8', ...headers }
		};
		if (this.cookies.size) {
			init.headers.cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
		}
		if (form) {
			init.body = new URLSearchParams(form);
			init.headers['content-type'] = 'application/x-www-form-urlencoded';
			// A form on this site, as a browser sends it (SvelteKit rejects form posts from other sites).
			init.headers.origin ??= url.origin;
		}
		const response = await fetch(url, init);
		for (const cookie of response.headers.getSetCookie()) {
			const [pair, ...attributes] = cookie.split(';');
			const [name, ...value] = pair.split('=');
			const expired = attributes.some((a) => /^\s*max-age=0\s*$/i.test(a) || /^\s*expires=thu, 01 jan 1970/i.test(a));
			if (expired) this.cookies.delete(name.trim());
			else this.cookies.set(name.trim(), value.join('='));
		}
		return new Page(response, new Uint8Array(await response.arrayBuffer()), url);
	}

	get(path: string, headers?: Record<string, string>) {
		return this.request(path, { headers });
	}

	post(path: string, form: Record<string, string> = {}, headers?: Record<string, string>) {
		return this.request(path, { method: 'POST', form, headers });
	}

	/** Follows a redirect on this site. */
	follow(page: Page) {
		if (!page.location) throw new Error(`not a redirect: ${page.status}`);
		return this.get(page.location);
	}

	/**
	 * Logs in through the real routes: the login button's POST, the mock Hack Club Auth (as this account), and back to
	 * /auth/callback. Returns the callback's response (a redirect to `origin`).
	 */
	async logIn({
		email = 'ada@example.com',
		sub = `hca-${email}`,
		givenName = 'Ada',
		slackId,
		origin = '/status'
	}: {
		email?: string;
		sub?: string;
		givenName?: string;
		slackId?: string;
		origin?: string;
	} = {}): Promise<Page> {
		const start = await this.post('/auth/hackclub', { origin });
		const authorize = new URL(start.headers.get('location') ?? '');
		authorize.searchParams.set('login_as', email);
		authorize.searchParams.set('sub', sub);
		authorize.searchParams.set('given_name', givenName);
		if (slackId) authorize.searchParams.set('slack_id', slackId);
		const back = await fetch(authorize, { redirect: 'manual' });
		return this.get(back.headers.get('location') ?? '');
	}

	logInAsAdmin() {
		return this.logIn({ email: 'admin@hackclub.com', givenName: 'Admin', slackId: ADMIN_SLACK_ID });
	}
}

export const ADMIN_SLACK_ID = 'UADMIN1';
