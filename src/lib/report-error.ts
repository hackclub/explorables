const sent = new Set<string>();

/** sends what broke in the browser to the server logs, once per message per page */
export function reportError(where: string, error: unknown) {
	const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
	if (sent.has(message) || sent.size > 20) return;
	sent.add(message);
	const stack = error instanceof Error ? (error.stack ?? '') : '';
	const body = JSON.stringify({ where, message, stack, path: location.pathname });
	try {
		navigator.sendBeacon('/client-errors', new Blob([body], { type: 'application/json' }));
	} catch {}
}
