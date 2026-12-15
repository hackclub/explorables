// reads back the addresses kept with project views (src/lib/server/ip.ts), for weeding out proxies and the like
//   IP_ENCRYPTION_KEY=... node scripts/decrypt-ip.js 'v1:...' ['v1:...' ...]
//   or one per line on stdin: psql -Atc "select ip from project_views where ip is not null" | node scripts/decrypt-ip.js
import { createDecipheriv, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const secret = process.env.IP_ENCRYPTION_KEY?.trim();
if (!secret) {
	console.error('Set IP_ENCRYPTION_KEY to the key the server uses.');
	process.exit(1);
}
const key = createHash('sha256').update(`explorables-ip-encryption:${secret}`).digest();

function decrypt(value) {
	if (!value.startsWith('v1:')) return null;
	try {
		const bytes = Buffer.from(value.slice(3), 'base64');
		const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
		decipher.setAuthTag(bytes.subarray(12, 28));
		return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8');
	} catch {
		return null;
	}
}

const values = process.argv.length > 2 ? process.argv.slice(2) : readFileSync(0, 'utf8').split('\n').filter(Boolean);
for (const value of values) console.log(decrypt(value.trim()) ?? `(can't read) ${value}`);
