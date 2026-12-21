import { expect, test } from 'vitest';
import { actionWith, linkWith } from './links.ts';

const at = (path: string) => new URL(path, 'https://example.com');

test('params are set and removed, leaving no stray question mark', () => {
	expect(linkWith(at('/projects/a'), { edit: 'true' })).toBe('/projects/a?edit=true');
	expect(linkWith(at('/projects/a?edit=true'), { edit: null })).toBe('/projects/a');
	expect(linkWith(at('/projects/a?review=true&edit=true'), { edit: null })).toBe('/projects/a?review=true');
	expect(linkWith(at('/projects/a?review=true&has=no+readme'), { review: null }, '/admin/projects')).toBe(
		'/admin/projects?has=no+readme'
	);
});

test('form actions keep the query', () => {
	expect(actionWith(at('/projects/a'), 'flag')).toBe('?/flag');
	expect(actionWith(at('/projects/a?review=true'), 'flag')).toBe('?review=true&/flag');
});
