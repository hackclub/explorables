// messages come from anyone in the Slack thread, so what they put in an href or a style is checked first

const LINK_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

/** a web or mail link, as slack's own client follows; anything else (javascript:, data:...) is undefined */
export function safeHref(url: unknown): string | undefined {
	if (typeof url !== 'string') return undefined;
	const parsed = URL.parse(url.trim());
	return parsed && LINK_PROTOCOLS.has(parsed.protocol) ? parsed.href : undefined;
}

/** a #rgb, #rgba, #rrggbb or #rrggbbaa color, else undefined, so a style can't load anything */
export const safeColor = (value: unknown): string | undefined =>
	typeof value === 'string' && /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value) ? value : undefined;

/** a whole number from 0 to `max`, else undefined, for counts that end up in attributes and styles */
export const safeCount = (value: unknown, max = 1000): number | undefined =>
	typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max ? value : undefined;
