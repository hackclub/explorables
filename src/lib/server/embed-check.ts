import { lookup } from 'node:dns';
import { request } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';

const PRIVATE = new BlockList();
for (const [net, prefix] of [
	['0.0.0.0', 8],
	['10.0.0.0', 8],
	['100.64.0.0', 10],
	['127.0.0.0', 8],
	['169.254.0.0', 16],
	['172.16.0.0', 12],
	['192.0.0.0', 24],
	['192.168.0.0', 16],
	['198.18.0.0', 15],
	['224.0.0.0', 3]
] as const) {
	PRIVATE.addSubnet(net, prefix, 'ipv4');
}
for (const [net, prefix] of [
	['::', 127],
	['64:ff9b::', 96],
	['100::', 64],
	['fc00::', 7],
	['fe80::', 10],
	['ff00::', 8]
] as const) {
	PRIVATE.addSubnet(net, prefix, 'ipv6');
}

export function isPublicAddress(address: string) {
	const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)?.[1];
	if (mapped) return isPublicAddress(mapped);
	const family = isIP(address);
	return family !== 0 && !PRIVATE.check(address, family === 4 ? 'ipv4' : 'ipv6');
}

// checked as the socket connects, so a name can't resolve to a public address and then a private one
const publicLookup: LookupFunction = (hostname, options, callback) => {
	lookup(hostname, { ...options, all: true }, (error, addresses) => {
		if (error) return callback(error, '', 0);
		if (!addresses.length || !addresses.every((a) => isPublicAddress(a.address))) {
			return callback(Object.assign(new Error(`${hostname} is not a public address`), { code: 'ENOTFOUND' }), '', 0);
		}
		if (options.all) return (callback as (e: null, a: typeof addresses) => void)(null, addresses);
		callback(null, addresses[0].address, addresses[0].family);
	});
};

function matchesSource(source: string, origin: URL) {
	if (source === '*') return true;
	if (/^[a-z][a-z0-9+.-]*:$/.test(source)) return source === origin.protocol;
	const host = source.match(/^(?:([a-z][a-z0-9+.-]*):\/\/)?(\*\.)?([^/:]+)(?::(\d+|\*))?/);
	if (!host) return false;
	const [, scheme, wildcard, name, port] = host;
	if (scheme && `${scheme}:` !== origin.protocol) return false;
	if (port && port !== '*' && port !== (origin.port || (origin.protocol === 'https:' ? '443' : '80'))) return false;
	return wildcard ? origin.hostname.endsWith(`.${name}`) : origin.hostname === name;
}

/** whether a page sending these headers lets `origin` frame it */
export function frameable(headers: { xFrameOptions?: string; csp?: string }, origin: URL) {
	const ancestors = (headers.csp ?? '')
		.split(',')
		.flatMap((policy) => policy.split(';'))
		.map((directive) => directive.trim().toLowerCase().split(/\s+/))
		.filter(([name]) => name === 'frame-ancestors')
		.map(([, ...sources]) => sources);
	if (ancestors.length) return ancestors.every((sources) => sources.some((source) => matchesSource(source, origin)));
	return !/\b(deny|sameorigin)\b/i.test(headers.xFrameOptions ?? '');
}

const header = (value: string | string[] | undefined) => (Array.isArray(value) ? value.join(', ') : value);

/** fetches only the headers of a public https page (null when it can't tell) */
export function checkEmbeddable(url: string, origin: URL, redirects = 3): Promise<boolean | null> {
	const target = URL.parse(url);
	if (target?.protocol !== 'https:' || target.port || target.username) return Promise.resolve(null);
	const literal = target.hostname.replace(/^\[|\]$/g, '');
	if (isIP(literal) && !isPublicAddress(literal)) return Promise.resolve(null);
	return new Promise((resolve) => {
		const req = request(
			target,
			{ method: 'GET', lookup: publicLookup, timeout: 5000, headers: { 'user-agent': 'ExplorablesEmbedCheck' } },
			(res) => {
				res.destroy();
				const location = res.headers.location;
				if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && location) {
					resolve(redirects > 0 ? checkEmbeddable(new URL(location, target).href, origin, redirects - 1) : null);
				} else if (res.statusCode && res.statusCode < 400) {
					resolve(
						frameable(
							{
								xFrameOptions: header(res.headers['x-frame-options']),
								csp: header(res.headers['content-security-policy'])
							},
							origin
						)
					);
				} else resolve(null);
			}
		);
		req.on('timeout', () => req.destroy());
		req.on('error', () => resolve(null));
		req.end();
	});
}
