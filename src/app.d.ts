import type { HcaIdentity } from '#lib/server/hca.ts';

declare global {
	namespace App {
		interface Error {
			message: string;
			problem?: 'logged_out' | 'not_admin';
		}
		interface Locals {
			user: HcaIdentity | null;
			isAdmin: boolean;
		}
		interface PageState {
			/** set once the stickers panel is opened or closed in-page (before that the url decides) */
			stickersOpen?: boolean;
		}
		interface PageData {
			wide?: boolean;
		}
	}
}
