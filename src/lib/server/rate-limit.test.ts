import { expect, test } from 'vitest';
import { allow, bucketOf } from './rate-limit.ts';

test('a key gets its limit within the window, then waits for old hits to age out', () => {
	const at = 1_000_000;
	expect([1, 2, 3].map(() => allow('t:1.2.3.4', 2, 1000, at))).toEqual([true, true, false]);
	expect(allow('t:5.6.7.8', 2, 1000, at)).toBe(true);
	expect(allow('t:1.2.3.4', 2, 1000, at + 1001)).toBe(true);
});

test('signups and searches count, other requests do not', () => {
	const url = (path: string) => new URL(`https://explorables.hackclub.com${path}`);
	expect(bucketOf('POST', url('/stickers?/stickers'))?.name).toBe('signup');
	expect(bucketOf('POST', url('/?/rsvp'))?.name).toBe('signup');
	expect(bucketOf('POST', url('/educator-workshop'))?.name).toBe('signup');
	expect(bucketOf('GET', url('/slack/directory?q=ada'))?.name).toBe('search');
	expect(bucketOf('GET', url('/projects/abcdefgh/comments/people?q=a'))?.name).toBe('search');
	expect(bucketOf('POST', url('/projects/abcdefgh?/edit'))).toBeNull();
	expect(bucketOf('GET', url('/stickers'))).toBeNull();
});
