import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto';
import { isIPv4, isIPv6 } from 'node:net';
import { IP_ENCRYPTION_KEY } from '$app/env/private';

// one secret, two keys: one encrypts addresses so they can be read back, one hashes networks so they can be counted
const derive = (purpose: string) => createHash('sha256').update(`explorables-${purpose}:${IP_ENCRYPTION_KEY}`).digest();
const ENCRYPTION_KEY = derive('ip-encryption');
const HASH_KEY = derive('ip-hash');

/** an IPv6 address's eight groups, or null; `::` and a trailing dotted IPv4 part are expanded */
function ipv6Groups(address: string): number[] | null {
	const halves = address.split('::');
	if (halves.length > 2) return null;
	const parts = halves.map((half) => (half ? half.split(':') : []));
	const last = parts[parts.length - 1];
	if (last.at(-1)?.includes('.')) {
		const v4 = (last.pop() as string).split('.').map(Number);
		last.push(((v4[0] << 8) | v4[1]).toString(16), ((v4[2] << 8) | v4[3]).toString(16));
	}
	const given = parts.flat().length;
	if (halves.length === 1 ? given !== 8 : given > 7) return null;
	const groups = halves.length === 1 ? parts[0] : [...parts[0], ...Array(8 - given).fill('0'), ...parts[1]];
	return groups.map((group) => Number.parseInt(group, 16));
}

/** the network one viewer counts as: an IPv4 address, or an IPv6 /64 (one connection holds a whole /64); null if it isn't an address */
export function ipNetwork(address: string): string | null {
	const plain = address
		.trim()
		.replace(/^\[|\]$/g, '')
		.replace(/%.*$/, '');
	if (isIPv4(plain)) return plain;
	if (!isIPv6(plain)) return null;
	const groups = ipv6Groups(plain);
	if (!groups) return null;
	// an IPv4 address written as IPv6 (::ffff:1.2.3.4) is that IPv4 address
	if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) {
		return [groups[6] >> 8, groups[6] & 255, groups[7] >> 8, groups[7] & 255].join('.');
	}
	return `${groups
		.slice(0, 4)
		.map((g) => g.toString(16))
		.join(':')}::/64`;
}

/** the same for every address in a network, and useless without IP_ENCRYPTION_KEY */
export function ipKey(address: string): string | null {
	const network = ipNetwork(address);
	return network && createHmac('sha256', HASH_KEY).update(network).digest('base64url');
}

/** AES-256-GCM, as `v1:` and base64 of iv, tag and ciphertext; scripts/decrypt-ip.js reads it back */
export function encryptIp(address: string): string {
	const iv = randomBytes(12);
	const cipher = createCipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
	const sealed = Buffer.concat([cipher.update(address, 'utf8'), cipher.final()]);
	return `v1:${Buffer.concat([iv, cipher.getAuthTag(), sealed]).toString('base64')}`;
}

export function decryptIp(value: string): string | null {
	if (!value.startsWith('v1:')) return null;
	try {
		const bytes = Buffer.from(value.slice(3), 'base64');
		const decipher = createDecipheriv('aes-256-gcm', ENCRYPTION_KEY, bytes.subarray(0, 12));
		decipher.setAuthTag(bytes.subarray(12, 28));
		return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8');
	} catch {
		return null;
	}
}
