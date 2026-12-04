import { describe, expect, test } from 'vitest';
import { annotate } from './annotate.ts';

describe('annotate', () => {
	test('splits the code around each mark, in order, keeping every character', () => {
		const code = '<p>Hi</p>';
		const segments = annotate(code, [{ label: '<p>', text: 'A paragraph.', marks: ['<p>', '</p>'] }]);
		expect(segments).toEqual([{ text: '<p>', note: 0 }, { text: 'Hi' }, { text: '</p>', note: 0 }]);
		expect(segments.map((s) => s.text).join('')).toBe(code);
	});

	test('a repeated mark takes the next spot that is still free', () => {
		const segments = annotate('<span>a</span><span>b</span>', [
			{ label: 'span', text: '', marks: ['<span>', '<span>'] }
		]);
		expect(segments.filter((s) => s.note === 0).length).toBe(2);
		expect(segments.map((s) => s.text)).toEqual(['<span>', 'a</span>', '<span>', 'b</span>']);
	});

	test('throws on a mark that is not in the code, so a typo shows up right away', () => {
		expect(() => annotate('<p></p>', [{ label: 'h1', text: '', marks: ['<h1>'] }])).toThrow('<h1>');
	});
});
