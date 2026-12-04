import { describe, expect, test } from 'vitest';
import { frameable, isPublicAddress } from './embed-check.ts';

const SITE = new URL('https://explorables.hackclub.com');

describe('frameable', () => {
	test('reads x-frame-options when there is no frame-ancestors', () => {
		expect(frameable({}, SITE)).toBe(true);
		expect(frameable({ xFrameOptions: 'DENY' }, SITE)).toBe(false);
		expect(frameable({ xFrameOptions: 'SAMEORIGIN' }, SITE)).toBe(false);
		expect(frameable({ xFrameOptions: 'ALLOW-FROM https://example.com' }, SITE)).toBe(true);
	});

	test('frame-ancestors wins over x-frame-options', () => {
		expect(frameable({ xFrameOptions: 'DENY', csp: 'frame-ancestors *' }, SITE)).toBe(true);
		expect(frameable({ csp: "default-src 'self'; frame-ancestors 'self' https://itch.io" }, SITE)).toBe(false);
		expect(frameable({ csp: "frame-ancestors 'none'" }, SITE)).toBe(false);
		expect(frameable({ csp: 'frame-ancestors https:' }, SITE)).toBe(true);
		expect(frameable({ csp: 'frame-ancestors https://*.hackclub.com' }, SITE)).toBe(true);
		expect(frameable({ csp: 'frame-ancestors explorables.hackclub.com' }, SITE)).toBe(true);
		expect(frameable({ csp: 'frame-ancestors https://hackclub.com' }, SITE)).toBe(false);
	});

	test('every policy has to allow it', () => {
		expect(frameable({ csp: 'frame-ancestors *, frame-ancestors https://itch.io' }, SITE)).toBe(false);
		expect(frameable({ csp: "script-src 'self', frame-ancestors *" }, SITE)).toBe(true);
	});
});

test('only public addresses pass', () => {
	for (const address of ['8.8.8.8', '185.199.108.153', '2606:4700::1111', '::ffff:8.8.8.8']) {
		expect(isPublicAddress(address), address).toBe(true);
	}
	for (const address of [
		'127.0.0.1',
		'10.1.2.3',
		'172.20.0.1',
		'192.168.1.1',
		'169.254.169.254',
		'100.100.1.1',
		'0.0.0.0',
		'::1',
		'::',
		'fd00::1',
		'fe80::1',
		'::ffff:127.0.0.1',
		'not an ip'
	]) {
		expect(isPublicAddress(address), address).toBe(false);
	}
});
