// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {
		interface Error {
			message: string;
			/** Why a page couldn't be shown, for pages that offer a way forward (like the login button). */
			problem?: 'logged_out' | 'not_admin' | 'expired' | 'failed';
		}
		interface Locals {
			/** Who's logged in with Hack Club Auth (hooks.server.ts), or null. */
			user: { sub: string; email: string; givenName: string | null; slackId: string | null } | null;
			isAdmin: boolean;
		}
		interface PageState {
			/** Whether the landing page's stickers star is open, once it's been opened or closed here (before that, the URL
			 * says: /stickers is open). Opened here, closing goes Back. */
			stickersOpen?: boolean;
		}
		interface PageData {
			/** Set by a page's load to widen the header, main column and footer together (admin's table). */
			wide?: boolean;
		}
	}
}

export {};
