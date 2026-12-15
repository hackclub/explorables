import { parseHTML } from 'linkedom';

export const PORTS = { app: 4501, bare: 4502, hca: 4503, slack: 4504 };
const APP = `http://localhost:${PORTS.app}`;
export const BARE = `http://localhost:${PORTS.bare}`;

export class Page {
	readonly status: number;
	readonly headers: Headers;
	readonly text: string;
	readonly url: URL;
	#document: Document | null = null;

	constructor(response: Response, text: string, url: URL) {
		this.status = response.status;
		this.headers = response.headers;
		this.text = text;
		this.url = url;
	}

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
			body,
			headers = {}
		}: {
			method?: string;
			form?: Record<string, string>;
			body?: FormData | string;
			headers?: Record<string, string>;
		} = {}
	): Promise<Page> {
		const url = new URL(path, this.base);
		// SvelteKit answers a form post that doesn't accept text/html with JSON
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
			// SvelteKit rejects form posts from other origins
			init.headers.origin ??= url.origin;
		}
		if (body) {
			init.body = body;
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
		return new Page(response, await response.text(), url);
	}

	get(path: string, headers?: Record<string, string>) {
		return this.request(path, { headers });
	}

	post(path: string, form: Record<string, string> = {}, headers?: Record<string, string>) {
		return this.request(path, { method: 'POST', form, headers });
	}

	// a multipart form post, for file uploads
	postFiles(path: string, fields: Record<string, string | Blob>) {
		const body = new FormData();
		for (const [name, value] of Object.entries(fields)) body.append(name, value);
		return this.request(path, { method: 'POST', body });
	}

	postJson(path: string, value: unknown) {
		return this.request(path, {
			method: 'POST',
			body: JSON.stringify(value),
			headers: { 'content-type': 'application/json' }
		});
	}

	follow(page: Page) {
		if (!page.location) throw new Error(`not a redirect: ${page.status}`);
		return this.get(page.location);
	}

	// returns /auth/callback's response, a redirect to `origin`
	async logIn({
		email = 'ada@example.com',
		sub = `hca-${email}`,
		givenName = 'Ada',
		slackId,
		address,
		claims = {},
		origin = '/status'
	}: {
		email?: string;
		sub?: string;
		givenName?: string;
		slackId?: string;
		/** an OIDC address claim */
		address?: Record<string, string>;
		/** more ID token claims, like family_name or birthdate */
		claims?: Record<string, string>;
		origin?: string;
	} = {}): Promise<Page> {
		const start = await this.post('/auth/hackclub', { origin });
		const authorize = new URL(start.headers.get('location') ?? '');
		authorize.searchParams.set('login_as', email);
		authorize.searchParams.set('sub', sub);
		authorize.searchParams.set('given_name', givenName);
		if (slackId) authorize.searchParams.set('slack_id', slackId);
		if (address) authorize.searchParams.set('address', JSON.stringify(address));
		for (const [key, value] of Object.entries(claims)) authorize.searchParams.set(key, value);
		const back = await fetch(authorize, { redirect: 'manual' });
		return this.get(back.headers.get('location') ?? '');
	}

	logInAsAdmin() {
		return this.logIn({ email: 'admin@hackclub.com', givenName: 'Admin', slackId: 'UADMIN1' });
	}
}
