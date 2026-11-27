import { describe, expect, test } from 'vitest';
import { parseProjectLink } from './project-link.ts';

const ID = '11111111-2222-4333-8444-555555555555';
const CANONICAL = `https://studio.code.org/projects/weblab2/${ID}`;

describe('parseProjectLink', () => {
	test('normalizes what students paste: trailing parts, query, hash, scheme, case and spaces', () => {
		for (const input of [
			CANONICAL,
			`${CANONICAL}/`,
			`${CANONICAL}/edit`,
			`${CANONICAL}/view`,
			`${CANONICAL}/edit/`,
			`${CANONICAL}/EDIT`,
			`${CANONICAL}?foo=bar`,
			`${CANONICAL}/view?share=1#top`,
			`  ${CANONICAL}  `,
			`http://studio.code.org/projects/weblab2/${ID}`,
			`studio.code.org/projects/weblab2/${ID}`,
			`https://STUDIO.code.org/projects/weblab2/${ID}`,
			`https://studio.code.org//projects/weblab2/${ID}`,
			`${CANONICAL}/remix`,
			`${CANONICAL}/edit/extra/stuff`,
			`${CANONICAL}/embed?nosource=1`
		]) {
			expect(parseProjectLink(input), input).toEqual({ url: CANONICAL, lab: 'weblab2', id: ID });
		}
	});

	test('allows any lab and non-UUID ids', () => {
		expect(parseProjectLink('https://studio.code.org/projects/applab/AbC_123-x')).toEqual({
			url: 'https://studio.code.org/projects/applab/AbC_123-x',
			lab: 'applab',
			id: 'AbC_123-x'
		});
	});

	test('rejects other sites, credentials, ports, schemes and paths', () => {
		for (const input of [
			'',
			'   ',
			'not a url',
			null,
			`https://code.org/projects/weblab2/${ID}`,
			`https://studio.code.org.evil.com/projects/weblab2/${ID}`,
			`https://evil.com/studio.code.org/projects/weblab2/${ID}`,
			`https://user:pass@studio.code.org/projects/weblab2/${ID}`,
			`https://studio.code.org:8443/projects/weblab2/${ID}`,
			`ftp://studio.code.org/projects/weblab2/${ID}`,
			`javascript:alert(1)//studio.code.org/projects/weblab2/${ID}`,
			'https://studio.code.org/projects/weblab2',
			'https://studio.code.org/projects/weblab2/',
			`https://studio.code.org/project/weblab2/${ID}`,
			'https://studio.code.org/s/ai-makerspace/lessons/1',
			`https://studio.code.org/projects/web%20lab/${ID}`,
			`https://studio.code.org/projects/weblab2/${'a'.repeat(101)}`
		]) {
			expect(parseProjectLink(input), JSON.stringify(input)).toBeNull();
		}
	});
});
