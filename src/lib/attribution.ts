const ATTRIBUTION_KEYS = ['ref', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;
export type Attribution = Partial<Record<(typeof ATTRIBUTION_KEYS)[number], string>>;

export const ATTRIBUTION_COOKIE = 'rh_attribution';
export const ATTRIBUTION_COOKIE_MAX_AGE = 60 * 60 * 24 * 90;
const MAX_LENGTH = 200;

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

export const serializeAttribution = (attribution: Attribution) => new URLSearchParams(attribution).toString();
export const parseAttributionCookie = (value: string | undefined) => readAttribution(new URLSearchParams(value ?? ''));

/** the form's values win as a set over the cookie's (never mixed, so a signup has one campaign) */
export const submittedAttribution = (fromForm: Attribution, fromCookie: Attribution) =>
	hasAttribution(fromForm) ? fromForm : fromCookie;
