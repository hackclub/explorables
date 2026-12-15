import { render } from 'svelte/server';
import { describe, expect, test } from 'vitest';
import CommentBody from './CommentBody.svelte';

// anyone in the Slack thread writes these, so nothing in them may run script or load from elsewhere
const directory = {
	getUser: (id: string) => ({ id, name: 'ada' }),
	getChannel: (id: string) => ({ id, name: 'explorables' }),
	getCustomEmoji: () => undefined
};
const html = (text: string, blocks: unknown[] | null = null) =>
	render(CommentBody, { props: { text, blocks, directory, viewer: null } }).body;
const section = (...elements: unknown[]) => [
	{ type: 'rich_text', elements: [{ type: 'rich_text_section', elements }] }
];

describe('comment rendering', () => {
	test('links only go to web and mail addresses', () => {
		const links = [
			html('<javascript:alert(1)|click>'),
			html('x', section({ type: 'link', url: 'javascript:alert(1)', text: 'click' })),
			html('x', section({ type: 'link', url: ' JavaScript:alert(1)', text: 'click' })),
			html('x', section({ type: 'link', url: 'data:text/html,<script>alert(1)</script>', text: 'click' })),
			html('x', section({ type: 'date', timestamp: 1, format: '{date}', url: 'javascript:alert(1)', fallback: 'd' })),
			html(
				'x',
				section({
					type: 'message_mention',
					url: 'javascript:alert(1)',
					channel_id: 'C1',
					author_id: 'U1',
					message_ts: '1'
				})
			)
		];
		for (const out of links) {
			expect(out).not.toMatch(/javascript:|data:text/i);
			expect(out).toMatch(/click|>d<|ada/);
		}
		expect(html('x', section({ type: 'link', url: 'https://example.com/a', text: 'ok' }))).toContain(
			'href="https://example.com/a"'
		);
		expect(html('<mailto:ada@example.com|mail>')).toContain('href="mailto:ada@example.com"');
	});

	test("styles can't load anything", () => {
		const outs = [
			html('x', section({ type: 'color', value: 'red url(https://attacker.example/a.png)' })),
			html('x', [
				{ type: 'context', elements: [{ type: 'image', image_url: 'https://attacker.example/b.png', alt_text: 'a' }] }
			]),
			html('x', [
				{
					type: 'rich_text',
					elements: [
						{
							type: 'rich_text_list',
							style: 'ordered',
							offset: 0,
							indent: '0; background: url(https://attacker.example/c.png)',
							elements: [{ type: 'rich_text_section', elements: [{ type: 'text', text: 'hi' }] }]
						}
					]
				}
			]),
			html('a <HEX:BLOCK red;background:url(https://attacker.example/d.png)> b')
		];
		for (const out of outs) expect(out).not.toMatch(/style="[^"]*url\(/);
		expect(html('x', section({ type: 'color', value: '#ff0000' }))).toContain('background: #ff0000');
		expect(html('#ff0000')).toContain('background: #ff0000');
	});
});
