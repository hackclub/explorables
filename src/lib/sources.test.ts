import { describe, expect, test } from 'vitest';
import { type SourceNode, sourceName, sourcePath, sourceText, sourceTree } from './sources.ts';

const row = (group: string, detail: string | null, medium: string | null, content: string | null, people = 1) => ({
	group,
	detail,
	placement: content ?? medium,
	ref: detail,
	utmSource: null,
	medium,
	campaign: null,
	content,
	referrer: null,
	overridden: false,
	people,
	welcomed: people,
	newcomers: 0
});
const shape = (nodes: SourceNode[]): unknown =>
	nodes.map((n) => {
		const named = n.children.filter((c) => !c.raw);
		return named.length ? { [`${n.label} ${n.people}`]: shape(named) } : `${n.label} ${n.people}`;
	});

describe('sources', () => {
	test('raw values read as names, and anything unknown reads Unknown', () => {
		expect(sourceName('slack_announcement')).toBe('Slack announcement');
		expect(sourceName('codeai')).toBe('code.org');
		expect(sourceName('home_page_special_banner')).toBe('Homepage banner');
		expect(sourceName('spring-newsletter_v2')).toBe('Spring newsletter v2');
		expect(sourceName('example.org')).toBe('example.org');
		expect(sourceName(null)).toBe('Unknown');
	});

	test('credit holds campaigns, campaigns hold buttons, and unknown comes last', () => {
		const tree = sourceTree([
			row('CodeAI', 'hourofai', 'landing_page', 'step1_sign_up', 3),
			row('CodeAI', 'hourofai', 'landing_page', 'hero_get_notified', 2),
			row('CodeAI', 'hourofai', null, null, 4),
			row('CodeAI', 'codeai', 'home_page', 'home_page_special_banner', 1),
			row('Hack Club', 'slack_announcement', null, null, 20),
			row('Unknown', null, null, null, 30)
		]);
		expect(shape(tree)).toEqual([
			{ 'Hack Club 20': ['Slack announcement 20'] },
			{
				'CodeAI 10': [
					{
						'Hour of AI site 9': ['Step 1 "Sign up" button 3', 'Top "Get notified" button 2', 'Unknown 4']
					},
					{ 'code.org 1': ['Homepage banner 1'] }
				]
			},
			'Unknown 30'
		]);
	});

	test('under every last row but Unknown is exactly what was stored, before any rules', () => {
		const [group, unknown] = sourceTree([
			row('CodeAI', 'codeai', 'home_page', 'home_page_special_banner', 2),
			{ ...row('CodeAI', 'codeai', 'home_page', 'home_page_special_banner'), ref: null, overridden: true },
			{ ...row('Unknown', null, null, null), ref: 'apple-app-site-association', overridden: true }
		]);
		expect(unknown.children).toEqual([]);
		const banner = group.children[0].children[0];
		expect(banner.children.map((c) => [c.label, c.people, c.raw])).toEqual([
			['ref=codeai utm_medium=home_page utm_content=home_page_special_banner', 2, true],
			['set by an admin; came with utm_medium=home_page utm_content=home_page_special_banner', 1, true]
		]);
	});

	test('a source reads as up to three names: who gets credit, the campaign, and the button', () => {
		expect(sourceText(sourcePath('CodeAI', 'hourofai', 'step1_sign_up'))).toBe(
			'CodeAI / Hour of AI site / Step 1 "Sign up" button'
		);
		expect(sourceText(sourcePath('Hack Club', 'slack_announcement', null))).toBe('Hack Club / Slack announcement');
		expect(sourceText(sourcePath('Unknown', null, null))).toBe('Unknown');
	});
});
