const CAMPAIGN_KEYS = ['ref', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;
// what their first visit looked like, kept from then on whatever links they follow later
const FIRST_VISIT_KEYS = ['referrer', 'landing', 'first_visit'] as const;
export type Attribution = Partial<Record<(typeof CAMPAIGN_KEYS)[number] | (typeof FIRST_VISIT_KEYS)[number], string>>;

export const ATTRIBUTION_COOKIE = 'rh_attribution';
export const ATTRIBUTION_COOKIE_MAX_AGE = 60 * 60 * 24 * 90;
const MAX_LENGTH = 200;
const URL_MAX_LENGTH = 400;

function pick(source: URLSearchParams | FormData, keys: readonly string[], max: number): Attribution {
	const out: Record<string, string> = {};
	for (const key of keys) {
		const value = source.get(key);
		if (typeof value !== 'string') continue;
		const trimmed = value.trim().slice(0, max);
		if (trimmed) out[key] = trimmed;
	}
	return out;
}

/** a link's or form's ref and utm values */
export const readAttribution = (source: URLSearchParams | FormData) => pick(source, CAMPAIGN_KEYS, MAX_LENGTH);

export const hasAttribution = (attribution: Attribution) => CAMPAIGN_KEYS.some((key) => attribution[key]);

const only = (keys: readonly (keyof Attribution)[]) => (attribution: Attribution) =>
	Object.fromEntries(keys.flatMap((key) => (attribution[key] ? [[key, attribution[key]]] : []))) as Attribution;
const campaignIn = only(CAMPAIGN_KEYS);
const firstVisitIn = only(FIRST_VISIT_KEYS);

/** the first visit: its referrer unless that's our own host or the login host, its landing path, and when */
export function firstVisitOf(referrer: string | null, url: URL, loginHost?: string): Attribution {
	let from: string | undefined;
	try {
		const host = referrer && new URL(referrer).host;
		if (host && host !== url.host && host !== loginHost) from = referrer.slice(0, URL_MAX_LENGTH);
	} catch {}
	return {
		...(from ? { referrer: from } : {}),
		landing: `${url.pathname}${url.search}`.slice(0, URL_MAX_LENGTH),
		first_visit: new Date().toISOString()
	};
}

/** the cookie after a visit: a tagged link replaces the campaign as a set, and the first visit never changes */
export function nextAttribution(saved: Attribution | null, tagged: Attribution, firstVisit: () => Attribution) {
	if (!hasAttribution(tagged) && saved) return null;
	const campaign = hasAttribution(tagged) ? tagged : {};
	return { ...campaign, ...(saved ? firstVisitIn(saved) : firstVisit()) };
}

export const serializeAttribution = (attribution: Attribution) =>
	new URLSearchParams(attribution as Record<string, string>).toString();
export const parseAttributionCookie = (value: string | undefined) => {
	const params = new URLSearchParams(value ?? '');
	return { ...readAttribution(params), ...pick(params, FIRST_VISIT_KEYS, URL_MAX_LENGTH) };
};

/** the form's campaign wins as a set over the cookie's (never mixed, so a signup has one campaign); the first visit is the cookie's */
export const submittedAttribution = (fromForm: Attribution, fromCookie: Attribution) => ({
	...campaignIn(hasAttribution(fromForm) ? fromForm : fromCookie),
	...firstVisitIn(fromCookie)
});

/** the first visit's time, if the cookie's value is one */
export function firstVisitDate(attribution: Attribution) {
	const date = attribution.first_visit ? new Date(attribution.first_visit) : null;
	return date && !Number.isNaN(date.getTime()) ? date : null;
}
