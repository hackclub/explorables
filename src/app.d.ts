import type { User } from '#lib/server/db/schema.ts';
import type { HcaIdentity } from '#lib/server/hca.ts';

declare global {
	namespace App {
		interface Error {
			message: string;
			problem?: 'logged_out' | 'not_admin';
		}
		interface Locals {
			user: HcaIdentity | null;
			/** the platform profile, once they've picked a username */
			account: User | null;
			isAdmin: boolean;
			/** sees the platform: everyone once it opens, admins before */
			platform: boolean;
		}
		interface PageState {
			/** set once the stickers panel is opened or closed in-page (before that the url decides) */
			stickersOpen?: boolean;
		}
		interface PageData {
			wide?: boolean;
			/** draws its own header and footer instead of the plain column */
			fullBleed?: boolean;
		}
	}
}
