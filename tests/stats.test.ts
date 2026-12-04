import { describe, expect, test } from 'vitest';
import { Browser } from './helpers/browser.ts';
import { createSignup } from './helpers/db.ts';

describe('/stats/hourofai', () => {
	test('anyone sees counted signups, and CodeAI ones per Eastern day', async () => {
		await createSignup({ email: 'a@example.com', ref: 'hourofai', createdAt: new Date('2026-11-30T15:00:00Z') });
		await createSignup({
			email: 'b@example.com',
			ref: 'HourOfAI',
			projectUrl: '',
			createdAt: new Date('2026-12-01T03:00:00Z')
		});
		await createSignup({ email: 'c@example.com', ref: 'hourofai', createdAt: new Date('2026-12-01T15:00:00Z') });
		await createSignup({ email: 'd@example.com', ref: 'hourofai', excludedFromStats: true });
		await createSignup({ email: 'e@example.com', ref: 'other' });
		await createSignup({ email: 'f@example.com' });

		const page = await new Browser().get('/stats/hourofai');
		expect(page.status).toBe(200);
		expect(page.texts('.numbers dd')).toEqual(['3/5,000', '2', '5']);
		expect(page.texts('tbody td').slice(0, 4)).toEqual(['Nov 30', '2', 'Dec 1', '1']);
	});

	test('with no CodeAI signups there is no chart', async () => {
		const page = await new Browser().get('/stats/hourofai');
		expect(page.texts('.numbers dd')).toEqual(['0/5,000', '0', '0']);
		expect(page.all('.chart')).toHaveLength(0);
	});
});
