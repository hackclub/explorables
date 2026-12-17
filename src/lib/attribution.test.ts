import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
	firstVisitOf,
	nextAttribution,
	parseAttributionCookie,
	serializeAttribution,
	submittedAttribution
} from './attribution.ts';

const url = new URL('https://explorables.hackclub.com/explore?tag=math');
const now = new Date('2026-12-16T20:00:00Z');

describe('attribution', () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(now);
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	test('a first visit keeps the site that sent them, never our own, with where and when they landed', () => {
		expect(firstVisitOf('https://chatgpt.com/', url)).toEqual({
			referrer: 'https://chatgpt.com/',
			landing: '/explore?tag=math',
			first_visit: '2026-12-16T20:00:00.000Z'
		});
		expect(firstVisitOf('https://explorables.hackclub.com/', url)).not.toHaveProperty('referrer');
		expect(firstVisitOf('not a url', url)).not.toHaveProperty('referrer');
		expect(firstVisitOf('https://auth.hackclub.com/', url, 'auth.hackclub.com')).not.toHaveProperty('referrer');
	});

	test('a tagged link replaces the campaign, but the first visit never changes', () => {
		const first = firstVisitOf('https://app.slack.com/', url);
		const visit = () => first;
		expect(nextAttribution(null, {}, visit)).toEqual(first);
		const saved = { ref: 'slack_announcement', ...first };
		expect(nextAttribution(saved, {}, visit)).toBeNull();
		expect(nextAttribution(saved, { ref: 'codeai', utm_source: 'codeai' }, () => ({}))).toEqual({
			ref: 'codeai',
			utm_source: 'codeai',
			...first
		});
		expect(parseAttributionCookie(serializeAttribution(saved))).toEqual(saved);
	});

	test("a form's campaign wins as a set, and the first visit comes from the cookie", () => {
		const cookie = {
			ref: 'hourofai',
			utm_source: 'hourofai',
			referrer: 'https://hourofai.org/',
			first_visit: now.toISOString()
		};
		expect(submittedAttribution({ utm_source: 'flyer' }, cookie)).toEqual({
			utm_source: 'flyer',
			referrer: 'https://hourofai.org/',
			first_visit: now.toISOString()
		});
		expect(submittedAttribution({}, cookie)).toEqual(cookie);
	});
});
