import { eq } from 'drizzle-orm';
import { describe, expect, test } from 'vitest';
import { EMPTY_SHIPPING } from '#lib/signup-form.ts';
import { addShip, createProject, createSignup, createUser } from '../../../tests/helpers/db.ts';
import { syncAirtable } from './airtable.ts';
import { db } from './db/index.ts';
import { ships, users, workshopSignups } from './db/schema.ts';

type Fields = Record<string, unknown>;

// just enough of Airtable's records API
function fakeAirtable() {
	const tables = new Map<string, Map<string, Fields>>();
	const calls: string[] = [];
	let next = 1;
	const table = (name: string) => {
		if (!tables.has(name)) tables.set(name, new Map());
		return tables.get(name) as Map<string, Fields>;
	};
	const fetch = async (input: string | URL | Request, init?: RequestInit) => {
		const url = new URL(String(input));
		const name = decodeURIComponent(url.pathname.split('/').at(-1) ?? '');
		const records = table(name);
		const method = init?.method ?? 'GET';
		calls.push(`${method} ${name}`);
		const body = init?.body ? JSON.parse(String(init.body)) : null;
		if (method === 'GET') {
			const wanted = url.searchParams.getAll('fields[]');
			const all = [...records].map(([id, fields]) => ({
				id,
				fields: Object.fromEntries(Object.entries(fields).filter(([key]) => wanted.includes(key)))
			}));
			const start = Number(url.searchParams.get('offset') ?? 0);
			const size = Number(url.searchParams.get('pageSize'));
			const offset = start + size < all.length ? String(start + size) : undefined;
			return Response.json({ records: all.slice(start, start + size), offset });
		}
		if (method === 'POST') {
			const created = body.records.map(({ fields }: { fields: Fields }) => ({ id: `rec${next++}`, fields }));
			for (const { id, fields } of created) records.set(id, { ...fields });
			return Response.json({ records: created });
		} else if (method === 'PATCH') {
			for (const { id, fields } of body.records) records.set(id, { ...records.get(id), ...fields });
		} else if (method === 'DELETE') {
			for (const id of url.searchParams.getAll('records[]')) records.delete(id);
		}
		return Response.json({});
	};
	const rows = (name: string) => [...table(name).values()];
	return { fetch: fetch as typeof globalThis.fetch, calls, rows, table, api: 'https://airtable.test' };
}

const options = (fake: ReturnType<typeof fakeAirtable>) => ({
	fetch: fake.fetch,
	api: fake.api,
	baseId: 'appTEST',
	token: 'test'
});

const at = (iso: string) => new Date(iso);

describe('the Airtable sync', () => {
	test('writes one row per person, leaving out tests', async () => {
		await createSignup({ email: 'rsvp@example.com', firstName: 'Rae', createdAt: at('2026-12-02T10:00:00Z') });
		await createSignup({ email: 'test@example.com', isTest: true });
		const ada = await createUser('ada', {
			email: 'ada@example.com',
			firstName: 'Ada L.',
			lastName: 'Lovelace',
			slackId: 'UADA',
			ref: 'slack_announcement',
			rsvpRef: 'hourofai',
			rsvpAt: at('2026-12-01T10:00:00Z'),
			createdAt: at('2026-12-01T10:00:00Z'),
			firstLoginAt: at('2026-12-14T23:00:00Z'),
			welcomedAt: at('2026-12-14T23:00:00Z')
		});
		await createProject(ada.id, { approvedAt: at('2026-12-15T01:00:00Z'), exampleBy: 'Someone' });
		const shipped = await createProject(ada.id, { approvedAt: at('2026-12-16T01:00:00Z') });
		await addShip(shipped.id, { decision: 'approved', tokens: 2, createdAt: at('2026-12-16T01:00:00Z') });
		await createProject(ada.id, { publicId: 'olddraft', approvedAt: null, createdAt: at('2026-12-14T23:00:00Z') });
		await createProject(ada.id, {
			publicId: 'newdraft',
			approvedAt: null,
			createdAt: at('2026-12-15T23:00:00Z'),
			playUrlAddedAt: at('2026-12-15T23:30:00Z')
		});
		await db.insert(workshopSignups).values({
			firstName: 'Grace',
			lastName: 'Hopper',
			email: 'grace@example.edu',
			school: 'Vassar',
			role: 'Teacher'
		});

		const fake = fakeAirtable();
		const result = await syncAirtable(options(fake));

		expect(result?.people).toEqual({ created: 2, updated: 0, deleted: 0, unchanged: 0 });
		expect(fake.rows('People')).toEqual([
			{
				Email: 'ada@example.com',
				'First Name': 'Ada L.',
				'Last Name': 'Lovelace',
				Username: 'ada',
				'Slack ID': 'UADA',
				Ref: 'hourofai',
				Source: 'CodeAI',
				'Source Campaign': 'Hour of AI site',
				'Source Detail': null,
				'Draft URL': 'https://explorables.hackclub.com/projects/newdraft',
				'Play Link Added At': '2026-12-15T23:30:00.000Z',
				'Source Link Added At': null,
				'Screenshot Added At': null,
				'Description Added At': null,
				'Signed Up At': '2026-12-01T10:00:00.000Z',
				'RSVP At': '2026-12-01T10:00:00.000Z',
				'First Login At': '2026-12-14T23:00:00.000Z',
				'Welcomed At': '2026-12-14T23:00:00.000Z',
				'First Shipped At': '2026-12-16T01:00:00.000Z',
				'Pioneer At': null,
				'Tokens Earned': 2
			},
			{
				Email: 'rsvp@example.com',
				'First Name': 'Rae',
				'Last Name': null,
				Username: null,
				'Slack ID': null,
				Ref: null,
				Source: 'Unknown',
				'Source Campaign': null,
				'Source Detail': null,
				'Draft URL': null,
				'Play Link Added At': null,
				'Source Link Added At': null,
				'Screenshot Added At': null,
				'Description Added At': null,
				'Signed Up At': '2026-12-02T10:00:00.000Z',
				'RSVP At': '2026-12-02T10:00:00.000Z',
				'First Login At': null,
				'Welcomed At': null,
				'First Shipped At': null,
				'Pioneer At': null,
				'Tokens Earned': 0
			}
		]);
		expect(fake.rows('Teachers')).toEqual([
			expect.objectContaining({
				Email: 'grace@example.edu',
				'First Name': 'Grace',
				'Last Name': 'Hopper',
				School: 'Vassar'
			})
		]);
	});

	test('writes nothing when nothing changed', async () => {
		await createSignup({ email: 'rsvp@example.com' });
		const fake = fakeAirtable();
		await syncAirtable(options(fake));
		fake.calls.length = 0;

		const result = await syncAirtable(options(fake));

		expect(result?.people).toEqual({ created: 0, updated: 0, deleted: 0, unchanged: 1 });
		expect(fake.calls).toEqual(['GET People', 'GET Teachers', 'GET YSWS Project Submission']);
	});

	test('updates changed columns, deletes rows marked as tests, and leaves other columns alone', async () => {
		const rsvp = await createSignup({ email: 'rsvp@example.com' });
		const ada = await createUser('ada', { email: 'ada@example.com' });
		const fake = fakeAirtable();
		await syncAirtable(options(fake));
		for (const fields of fake.table('People').values()) fields.Notes = 'ours';

		await db.update(users).set({ isTest: true }).where(eq(users.id, rsvp.id));
		await db.update(users).set({ username: 'ada2', sourceOverride: 'codeai' }).where(eq(users.id, ada.id));
		const result = await syncAirtable(options(fake));

		expect(result?.people).toEqual({ created: 0, updated: 1, deleted: 1, unchanged: 0 });
		expect(fake.rows('People')).toEqual([
			expect.objectContaining({ Email: 'ada@example.com', Username: 'ada2', Source: 'CodeAI', Notes: 'ours' })
		]);
	});

	test('reads every page and deletes rows it does not know', async () => {
		for (let i = 0; i < 120; i++) await createSignup({ email: `rsvp${i}@example.com` });
		const fake = fakeAirtable();
		for (let i = 0; i < 120; i++) fake.table('People').set(`keep${i}`, { Email: `rsvp${i}@example.com` });
		for (let i = 0; i < 5; i++) fake.table('People').set(`old${i}`, { Email: `old${i}@example.com` });

		const result = await syncAirtable(options(fake));

		expect(result?.people.deleted).toBe(5);
		expect(fake.rows('People')).toHaveLength(120);
	});

	test('reports accounts with no email', async () => {
		await createSignup({ email: 'rsvp@example.com' });
		await createUser('ada', { slackId: 'UADA' });
		const fake = fakeAirtable();

		const result = await syncAirtable(options(fake));

		expect(result?.missingEmail).toEqual(['UADA']);
		expect(fake.rows('People')).toEqual([expect.objectContaining({ Email: 'rsvp@example.com', Username: null })]);
	});

	test('a dry run writes nothing', async () => {
		await createSignup({ email: 'rsvp@example.com' });
		const fake = fakeAirtable();

		const result = await syncAirtable({ ...options(fake), dryRun: true });

		expect(result?.people.created).toBe(1);
		expect(fake.calls).toEqual(['GET People', 'GET Teachers', 'GET YSWS Project Submission']);
	});

	test('files an approved ship for the Unified database, linked to its person', async () => {
		const ada = await createUser('ada', {
			email: 'Ada@example.com',
			firstName: 'Ada',
			lastName: 'Lovelace',
			birthdate: '2010-01-02',
			hackatimeId: 61,
			hcaShipping: { ...EMPTY_SHIPPING, address_line1: '1 Main St', city: 'Shelburne', country: 'US' }
		});
		const project = await createProject(ada.id, {
			publicId: 'skyblue1',
			sourceUrl: 'https://github.com/ada/sky',
			thumbnailKey: 'thumbnails/sky.webp'
		});
		const ship = await addShip(project.id, {
			decision: 'approved',
			hours: 7.7,
			technicalFeatures: 'A prism',
			reviewedAt: at('2026-12-23T01:00:00Z'),
			shippedBy: ada.id,
			justification: 'Steady commits',
			deflation: 'Rounded down',
			hackatimeProjects: ['sky', 'sky-2'],
			hackatimeSeconds: 28_000,
			createdAt: at('2026-12-21T10:00:00Z')
		});
		const waiting = await createProject(ada.id, { approvedAt: null });
		await addShip(waiting.id, { shippedBy: ada.id });

		const fake = fakeAirtable();
		await syncAirtable(options(fake));

		const [personId] = fake.table('People').keys();
		expect(fake.rows('YSWS Project Submission')).toEqual([
			{
				'Ship ID': ship.id,
				'Project Title': 'Why is the sky blue?',
				'Review URL': 'https://explorables.hackclub.com/projects/skyblue1?review',
				'Approved At': '2026-12-23T01:00:00.000Z',
				Person: [personId],
				'Code URL': 'https://github.com/ada/sky',
				'Playable URL': 'https://ada.github.io/sky/',
				Screenshot: [{ url: 'https://explorables.hackclub.com/uploads/thumbnails/sky.jpg', filename: 'sky.jpg' }],
				Description: null,
				'First Name': 'Ada',
				'Last Name': 'Lovelace',
				Email: 'Ada@example.com',
				Birthday: '2010-01-02',
				'GitHub Username': 'ada',
				'Address (Line 1)': '1 Main St',
				'Address (Line 2)': null,
				City: 'Shelburne',
				'State / Province': null,
				'ZIP / Postal Code': null,
				Country: 'US',
				'Optional - Override Hours Spent': 7.7,
				'Justification - Hackatime Project Name(s) + Date Range(s)':
					'sky 12/7/2026-12/21/2026, sky-2 12/7/2026-12/21/2026',
				'Justification - Submitter Hackatime ID': '61',
				'Justification - Specific Technical Features': 'A prism',
				'Justification - Deflation Justification': 'Rounded down',
				'Justification - Alternate Tracking Method': null,
				'Justification - Additional Justification': 'Steady commits'
			}
		]);
		expect((await syncAirtable(options(fake)))?.submissions).toEqual({
			created: 0,
			updated: 0,
			deleted: 0,
			unchanged: 1
		});
	});

	test('leaves submitted and hand-added submissions alone, and deletes ones no longer approved', async () => {
		const ada = await createUser('ada', { email: 'ada@example.com' });
		const project = await createProject(ada.id);
		const ship = await addShip(project.id, {
			decision: 'approved',
			hours: 2,
			justification: 'Timed it',
			shippedBy: ada.id
		});
		const fake = fakeAirtable();
		await syncAirtable(options(fake));
		const [row] = fake.rows('YSWS Project Submission');
		expect(row).toMatchObject({ 'Justification - Alternate Tracking Method': 'Timed it' });
		fake.table('YSWS Project Submission').set('byhand', { 'Code URL': 'https://github.com/x/y' });

		await db.update(ships).set({ hours: 3 }).where(eq(ships.id, ship.id));
		expect((await syncAirtable(options(fake)))?.submissions.updated).toBe(1);

		for (const locked of [
			'Automation - Submit to Unified YSWS',
			'Automation - First Submitted At',
			'Automation - YSWS Record ID'
		]) {
			const [submitted] = fake.table('YSWS Project Submission').values();
			submitted[locked] = true;
			await db.update(ships).set({ hours: 4 }).where(eq(ships.id, ship.id));
			expect((await syncAirtable(options(fake)))?.submissions.updated).toBe(0);
			delete submitted[locked];
		}

		await db.update(ships).set({ decision: null }).where(eq(ships.id, ship.id));
		const [submitted] = fake.table('YSWS Project Submission').values();
		submitted['Automation - Submit to Unified YSWS'] = true;
		expect((await syncAirtable(options(fake)))?.submissions.deleted).toBe(0);
		delete submitted['Automation - Submit to Unified YSWS'];
		expect((await syncAirtable(options(fake)))?.submissions.deleted).toBe(1);
		expect(fake.rows('YSWS Project Submission')).toEqual([{ 'Code URL': 'https://github.com/x/y' }]);
	});

	test('refuses to delete most of a table', async () => {
		await createSignup({ email: 'rsvp@example.com' });
		const fake = fakeAirtable();
		for (let i = 0; i < 30; i++) fake.table('People').set(`old${i}`, { Email: `old${i}@example.com` });

		await expect(syncAirtable(options(fake))).rejects.toThrow('Refusing to delete 30 of 30 rows in People.');
		expect(fake.rows('People')).toHaveLength(30);
	});
});
