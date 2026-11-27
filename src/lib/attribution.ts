// First-touch attribution (CodeAI links with ?ref=hourofai, and utm_* tags). Any page visited with them remembers
// them in a cookie (hooks.server.ts), so a later signup without them (new tab, bookmark, typed URL) still counts; the
// most recent campaign link wins. The signup form also carries them in hidden fields, which works with cookies blocked.
export const ATTRIBUTION_KEYS = ['ref', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;
export type AttributionKey = (typeof ATTRIBUTION_KEYS)[number];
export type Attribution = Partial<Record<AttributionKey, string>>;

export const ATTRIBUTION_COOKIE = 'rh_attribution';
export const ATTRIBUTION_COOKIE_MAX_AGE = 60 * 60 * 24 * 90; // 90 days
const MAX_LENGTH = 200;

/** ref/utm_* values from a query string or form: empty ones dropped, long ones cut. */
export function readAttribution(source: URLSearchParams | FormData): Attribution {
	const out: Attribution = {};
	for (const key of ATTRIBUTION_KEYS) {
		const value = source.get(key);
		if (typeof value !== 'string') continue;
		const trimmed = value.trim().slice(0, MAX_LENGTH);
		if (trimmed) out[key] = trimmed;
	}
	return out;
}

export const hasAttribution = (attribution: Attribution) => Object.keys(attribution).length > 0;

/** Cookie value: a query string, re-checked by readAttribution on the way back in. */
export const serializeAttribution = (attribution: Attribution) => new URLSearchParams(attribution).toString();
export const parseAttributionCookie = (value: string | undefined) => readAttribution(new URLSearchParams(value ?? ''));

/** For a submission: the form's values win as a set, else the cookie's. Never mixed, so one signup never combines
 * two campaigns. */
export const submittedAttribution = (fromForm: Attribution, fromCookie: Attribution) =>
	hasAttribution(fromForm) ? fromForm : fromCookie;
