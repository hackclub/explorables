import { execFileSync } from 'node:child_process';
import { describe, expect, test } from 'vitest';
import { encryptIp, ipKey, ipNetwork } from './ip.ts';

describe('view addresses', () => {
	test('a viewer is an IPv4 address or an IPv6 /64', () => {
		expect(ipNetwork('203.0.113.7')).toBe('203.0.113.7');
		expect(ipNetwork('::ffff:203.0.113.7')).toBe('203.0.113.7');
		expect(ipNetwork('::ffff:cb00:7107')).toBe('203.0.113.7');
		expect(ipNetwork('2001:db8:1:2:3:4:5:6')).toBe('2001:db8:1:2::/64');
		expect(ipNetwork('2001:db8:1:2::9')).toBe('2001:db8:1:2::/64');
		expect(ipNetwork('2001:db8::')).toBe('2001:db8:0:0::/64');
		expect(ipNetwork('[2001:db8:1:2::9]')).toBe('2001:db8:1:2::/64');
		expect(ipNetwork('fe80::1%eth0')).toBe('fe80:0:0:0::/64');
		expect(ipNetwork('::1')).toBe('0:0:0:0::/64');
		expect(ipNetwork('not an address')).toBeNull();
	});

	test('one network hashes the same, and different ones differently', () => {
		expect(ipKey('2001:db8:1:2::1')).toBe(ipKey('2001:db8:1:2:ffff::'));
		expect(ipKey('2001:db8:1:3::1')).not.toBe(ipKey('2001:db8:1:2::1'));
		expect(ipKey('203.0.113.7')).toBe(ipKey('::ffff:203.0.113.7'));
		expect(ipKey('203.0.113.7')).not.toBe(ipKey('203.0.113.8'));
		expect(ipKey('203.0.113.7')).not.toContain('203');
	});

	test('addresses read back only with the key, and never encrypt the same twice', () => {
		const sealed = encryptIp('2001:db8:1:2::9');
		expect(sealed).not.toContain('2001');
		expect(encryptIp('2001:db8:1:2::9')).not.toBe(sealed);
		const tampered = `${sealed.slice(0, -4)}AAAA`;
		const read = execFileSync('node', ['scripts/decrypt-ip.js', sealed, tampered, 'nonsense'], { encoding: 'utf8' });
		expect(read.trim().split('\n')).toEqual(['2001:db8:1:2::9', `(can't read) ${tampered}`, "(can't read) nonsense"]);
	});
});
