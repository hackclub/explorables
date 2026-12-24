import { createHash } from 'node:crypto';
import { and, eq, isNotNull, sql } from 'drizzle-orm';
import { sourcePath } from '#lib/sources.ts';
import { dev } from '$app/env';
import { AIRTABLE_BASE_ID, AIRTABLE_TOKEN, SITE_ORIGIN } from '$app/env/private';
import { db } from './db/index.ts';
import { projects, ships, users } from './db/schema.ts';
import { shippingOf } from './prizes.ts';
import { objectUrl, slackImageKey } from './storage.ts';

type Kind = 'text' | 'date' | 'number' | 'link' | 'image';
type Value = string | number | null;
type Row = Record<string, Value>;

// the sync owns these tables and only these columns in them
const PEOPLE = {
	table: 'People',
	key: 'Email',
	columns: {
		Email: 'text',
		'First Name': 'text',
		'Last Name': 'text',
		Username: 'text',
		'Slack ID': 'text',
		Ref: 'text',
		Source: 'text',
		'Source Campaign': 'text',
		'Source Detail': 'text',
		'Draft URL': 'text',
		'Play Link Added At': 'date',
		'Source Link Added At': 'date',
		'Screenshot Added At': 'date',
		'Description Added At': 'date',
		'Signed Up At': 'date',
		'RSVP At': 'date',
		'First Login At': 'date',
		'Welcomed At': 'date',
		'First Shipped At': 'date',
		'Pioneer At': 'date',
		'Tokens Earned': 'number'
	}
} as const satisfies Table;

const TEACHERS = {
	table: 'Teachers',
	key: 'Email',
	columns: {
		Email: 'text',
		'First Name': 'text',
		'Last Name': 'text',
		School: 'text',
		Role: 'text',
		Ref: 'text',
		'Workshop Signup At': 'date'
	}
} as const satisfies Table;

// approved ships, in the Unified database's own submission table. rows are left alone once submitted or without a ship id
const SUBMISSIONS = {
	table: 'YSWS Project Submission',
	key: 'Ship ID',
	lockedBy: ['Automation - Submit to Unified YSWS', 'Automation - First Submitted At', 'Automation - YSWS Record ID'],
	columns: {
		'Ship ID': 'number',
		'Project Title': 'text',
		'Review URL': 'text',
		'Approved At': 'date',
		Person: 'link',
		'Code URL': 'text',
		'Playable URL': 'text',
		Screenshot: 'image',
		Description: 'text',
		'First Name': 'text',
		'Last Name': 'text',
		Email: 'text',
		Birthday: 'text',
		'GitHub Username': 'text',
		'Address (Line 1)': 'text',
		'Address (Line 2)': 'text',
		City: 'text',
		'State / Province': 'text',
		'ZIP / Postal Code': 'text',
		Country: 'text',
		'Optional - Override Hours Spent': 'number',
		'Justification - Hackatime Project Name(s) + Date Range(s)': 'text',
		'Justification - Submitter Hackatime ID': 'text',
		'Justification - Specific Technical Features': 'text',
		'Justification - Deflation Justification': 'text',
		'Justification - Alternate Tracking Method': 'text',
		'Justification - Additional Justification': 'text'
	}
} as const satisfies Table;

type Table = { table: string; key: string; lockedBy?: readonly string[]; columns: Record<string, Kind> };

const SITE = SITE_ORIGIN ?? 'https://explorables.hackclub.com';
const LOCK_ID = 727_000_002;

// airtable keeps date-times to the second
const date = (value: Date | string | null) => {
	if (!value) return null;
	const time = new Date(value).getTime();
	return new Date(time - (time % 1000)).toISOString();
};
const text = (value: string | null | undefined) => value?.trim() || null;

type PersonRow = {
	hca_sub: string | null;
	email: string | null;
	first_name: string | null;
	last_name: string | null;
	username: string | null;
	slack_id: string | null;
	ref: string | null;
	source_group: string;
	source: string | null;
	placement: string | null;
	created_at: Date;
	rsvp_at: Date | null;
	first_login_at: Date | null;
	welcomed_at: Date | null;
	pioneer_at: Date | null;
	draft: string | null;
	play_url_added_at: Date | null;
	source_url_added_at: Date | null;
	thumbnail_added_at: Date | null;
	description_added_at: Date | null;
	first_shipped_at: Date | null;
	tokens: number;
};

const sourceColumns = ([credit, campaign, detail]: string[]) => ({
	Source: credit,
	'Source Campaign': campaign ?? null,
	'Source Detail': detail ?? null
});

async function peopleRows(): Promise<{ rows: Row[]; missingEmail: string[] }> {
	const people = await db.execute<PersonRow>(sql`
		select u.hca_sub, u.email, u.first_name, u.last_name, u.username, u.slack_id, credited_ref(u) as ref,
			source_group(source_detail(u)) as source_group, source_detail(u) as source, source_placement(u) as placement,
			u.created_at, u.rsvp_at, u.first_login_at, u.welcomed_at, u.pioneer_at,
			d.public_id as draft, d.play_url_added_at, d.source_url_added_at, d.thumbnail_added_at, d.description_added_at,
			(select min(s.created_at) from ships s join project_authors pa on pa.project_id = s.project_id
				where pa.user_id = u.id) as first_shipped_at,
			(select coalesce(sum(s.tokens), 0)::int from ships s join project_authors pa on pa.project_id = s.project_id
				where pa.user_id = u.id and s.decision = 'approved' and s.tokens is not null) as tokens
		from users u
		left join lateral (
			select p.* from projects p join project_authors pa on pa.project_id = p.id
			where pa.user_id = u.id and p.approved_at is null order by p.created_at desc limit 1
		) d on true
		where not u.is_test
		order by u.welcomed_at is null, u.hca_sub is null, u.created_at`);

	const missingEmail = people
		.filter((person) => !person.email)
		.map((person) => person.slack_id ?? person.hca_sub ?? '');
	const rows = new Map<string, Row>();
	for (const person of people) {
		const email = person.email?.toLowerCase();
		// rows can share an email (accounts first, then the oldest, keep it)
		if (!email || rows.has(email)) continue;
		rows.set(email, {
			Email: email,
			'First Name': text(person.first_name),
			'Last Name': text(person.last_name),
			Username: person.username,
			'Slack ID': person.slack_id,
			Ref: person.ref,
			// who gets credit, then the campaign, then the button (see sources.ts), each empty when not known
			...sourceColumns(sourcePath(person.source_group, person.source, person.placement)),
			'Draft URL': person.draft ? `${SITE}/projects/${person.draft}` : null,
			'Play Link Added At': date(person.play_url_added_at),
			'Source Link Added At': date(person.source_url_added_at),
			'Screenshot Added At': date(person.thumbnail_added_at),
			'Description Added At': date(person.description_added_at),
			'Signed Up At': date(person.created_at),
			'RSVP At': date(person.rsvp_at),
			'First Login At': date(person.first_login_at),
			'Welcomed At': date(person.welcomed_at),
			'First Shipped At': date(person.first_shipped_at),
			'Pioneer At': date(person.pioneer_at),
			'Tokens Earned': person.tokens
		});
	}
	const bySignup = [...rows.values()].sort((a, b) =>
		String(a['Signed Up At']).localeCompare(String(b['Signed Up At']))
	);
	return { rows: bySignup, missingEmail };
}

async function teacherRows(): Promise<Row[]> {
	const teachers = await db.execute<{
		email: string;
		first_name: string;
		last_name: string;
		school: string;
		role: string;
		ref: string | null;
		created_at: Date;
	}>(sql`select email, first_name, last_name, school, role, ref, created_at from workshop_signups order by created_at`);
	return teachers.map((teacher) => ({
		Email: teacher.email.toLowerCase(),
		'First Name': text(teacher.first_name),
		'Last Name': text(teacher.last_name),
		School: text(teacher.school),
		Role: text(teacher.role),
		Ref: text(teacher.ref)?.toLowerCase() ?? null,
		'Workshop Signup At': date(teacher.created_at)
	}));
}

const HACKATIME_FROM = '12/7/2026';
const slashDate = (at: Date) => `${at.getUTCMonth() + 1}/${at.getUTCDate()}/${at.getUTCFullYear()}`;

/** one row per approved ship, under whoever shipped it, with Person as their email until People's record ids are known */
async function submissionRows(): Promise<Row[]> {
	const approved = await db
		.select({ ship: ships, project: projects, user: users })
		.from(ships)
		.innerJoin(projects, eq(projects.id, ships.projectId))
		.innerJoin(users, eq(users.id, ships.shippedBy))
		.where(and(eq(ships.decision, 'approved'), isNotNull(ships.hours), eq(users.isTest, false)))
		.orderBy(ships.id);
	return approved.map(({ ship, project, user }) => {
		const address = shippingOf(user);
		const tracked = ship.hackatimeSeconds ? (ship.hackatimeProjects ?? []) : [];
		return {
			'Ship ID': ship.id,
			'Project Title': text(project.title),
			'Review URL': `${SITE}/projects/${project.publicId}?review`,
			'Approved At': date(ship.reviewedAt),
			Person: user.email?.toLowerCase() ?? null,
			'Code URL': text(project.sourceUrl),
			'Playable URL': text(project.playUrl),
			Screenshot: project.thumbnailKey && new URL(objectUrl(slackImageKey(project.thumbnailKey)), SITE).href,
			Description: text(project.description),
			'First Name': text(user.firstName),
			'Last Name': text(user.lastName),
			Email: user.email,
			Birthday: user.birthdate,
			'GitHub Username': project.sourceUrl.match(/^https?:\/\/(?:www\.)?github\.com\/([^/?#]+)/i)?.[1] ?? null,
			'Address (Line 1)': text(address.address_line1),
			'Address (Line 2)': text(address.address_line2),
			City: text(address.city),
			'State / Province': text(address.state),
			'ZIP / Postal Code': text(address.postal_code),
			Country: text(address.country),
			'Optional - Override Hours Spent': ship.hours,
			// the window scripts/hackatime.js measured
			'Justification - Hackatime Project Name(s) + Date Range(s)':
				tracked.map((name) => `${name} ${HACKATIME_FROM}-${slashDate(ship.createdAt)}`).join(', ') || null,
			'Justification - Submitter Hackatime ID': tracked.length && user.hackatimeId ? String(user.hackatimeId) : null,
			'Justification - Specific Technical Features': ship.technicalFeatures,
			'Justification - Deflation Justification': ship.deflation,
			'Justification - Alternate Tracking Method': tracked.length ? null : ship.justification,
			'Justification - Additional Justification': tracked.length ? ship.justification : null
		};
	});
}

type Fetch = typeof fetch;
type AirtableRecord = { id: string; fields: Record<string, unknown> };
type Counts = { created: number; updated: number; deleted: number; unchanged: number };
type SyncResult = { people: Counts; teachers: Counts; submissions: Counts; missingEmail: string[] };

const normalize = (kind: Kind, value: unknown): Value => {
	if (value === undefined || value === null || value === '') return null;
	if (kind === 'date') return date(String(value));
	if (kind === 'number') return Number(value);
	if (kind === 'link') return Array.isArray(value) ? (value[0] ?? null) : String(value);
	// airtable serves its own copy, so only the file name can be compared
	if (kind === 'image') return Array.isArray(value) ? (value[0]?.filename ?? null) : fileName(String(value));
	return String(value).trim() || null;
};

const fileName = (url: string) => url.slice(url.lastIndexOf('/') + 1);

const cell = (kind: Kind, value: Value) => {
	if (value === null) return null;
	if (kind === 'link') return [value];
	if (kind === 'image') return [{ url: value, filename: fileName(String(value)) }];
	return value;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function client(baseId: string, token: string, fetcher: Fetch, api: string) {
	let last = 0;
	return async function call(table: string, init: { method?: string; query?: URLSearchParams; body?: unknown } = {}) {
		for (let attempt = 0; ; attempt++) {
			// airtable allows 5 requests a second per base
			const wait = last + 220 - Date.now();
			if (wait > 0) await sleep(wait);
			last = Date.now();
			const url = `${api}/v0/${baseId}/${encodeURIComponent(table)}${init.query ? `?${init.query}` : ''}`;
			const response = await fetcher(url, {
				method: init.method ?? 'GET',
				headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
				body: init.body === undefined ? undefined : JSON.stringify(init.body)
			});
			if (response.status === 429 && attempt < 2) {
				await sleep(30_000);
				continue;
			}
			if (!response.ok)
				throw new Error(`Airtable ${init.method ?? 'GET'} ${table}: ${response.status} ${await response.text()}`);
			return response.json();
		}
	};
}

const chunks = <T>(items: T[], size = 10) =>
	Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size));

async function syncTable(
	call: ReturnType<typeof client>,
	{ table, key, lockedBy, columns }: Table,
	rows: Row[],
	dryRun: boolean
): Promise<{ counts: Counts; ids: Map<string, string> }> {
	const names = Object.keys(columns);
	const keyOf = (value: unknown) =>
		String(value ?? '')
			.trim()
			.toLowerCase();
	const cells = (row: Row, only = names) =>
		Object.fromEntries(only.map((name) => [name, cell(columns[name], row[name])]));
	const existing: AirtableRecord[] = [];
	let offset: string | undefined;
	do {
		const query = new URLSearchParams({ pageSize: '100' });
		for (const name of [...names, ...(lockedBy ?? [])]) query.append('fields[]', name);
		if (offset) query.set('offset', offset);
		const page = (await call(table, { query })) as { records: AirtableRecord[]; offset?: string };
		existing.push(...page.records);
		offset = page.offset;
	} while (offset);

	const wanted = new Map(rows.map((row) => [keyOf(row[key]), row]));
	const ids = new Map<string, string>();
	const updates: { id: string; fields: Record<string, unknown> }[] = [];
	const deletes: string[] = [];
	let unchanged = 0;
	for (const record of existing) {
		const id = keyOf(record.fields[key]);
		const locked = lockedBy?.some((name) => record.fields[name]);
		const row = wanted.get(id);
		if (!row || ids.has(id)) {
			if (!lockedBy || (id && !row && !locked)) deletes.push(record.id);
			continue;
		}
		ids.set(id, record.id);
		const changed = locked
			? []
			: names.filter((name) => normalize(columns[name], record.fields[name]) !== normalize(columns[name], row[name]));
		if (changed.length) updates.push({ id: record.id, fields: cells(row, changed) });
		else unchanged++;
	}
	const creates = rows.filter((row) => !ids.has(keyOf(row[key])));
	const counts = { created: creates.length, updated: updates.length, deleted: deletes.length, unchanged };
	if (dryRun) return { counts, ids };
	// a wrong base or a local database would otherwise wipe the real rows
	if (existing.length >= 20 && deletes.length > existing.length / 4) {
		throw new Error(`Refusing to delete ${deletes.length} of ${existing.length} rows in ${table}.`);
	}

	for (const batch of chunks(creates)) {
		const created = (await call(table, {
			method: 'POST',
			body: { records: batch.map((row) => ({ fields: cells(row) })) }
		})) as { records: AirtableRecord[] };
		for (const record of created.records) ids.set(keyOf(record.fields[key]), record.id);
	}
	for (const batch of chunks(updates)) await call(table, { method: 'PATCH', body: { records: batch } });
	for (const batch of chunks(deletes)) {
		const query = new URLSearchParams();
		for (const id of batch) query.append('records[]', id);
		await call(table, { method: 'DELETE', query });
	}
	return { counts, ids };
}

export const airtableConfigured = () => Boolean(AIRTABLE_TOKEN && AIRTABLE_BASE_ID);

async function wantedRows() {
	const [{ rows, missingEmail }, teachers, submissions] = await Promise.all([
		peopleRows(),
		teacherRows(),
		submissionRows()
	]);
	return { rows, teachers, submissions, missingEmail };
}

const fingerprint = (wanted: Awaited<ReturnType<typeof wantedRows>>) =>
	createHash('sha256')
		.update(JSON.stringify([wanted.rows, wanted.teachers, wanted.submissions]))
		.digest('hex');

export async function syncAirtable(
	options: { fetch?: Fetch; baseId?: string; token?: string; api?: string; dryRun?: boolean } = {},
	wanted?: Awaited<ReturnType<typeof wantedRows>>
): Promise<SyncResult | null> {
	const baseId = options.baseId ?? AIRTABLE_BASE_ID;
	const token = options.token ?? AIRTABLE_TOKEN;
	if (!baseId || !token) throw new Error('Airtable is not set up.');
	const call = client(baseId, token, options.fetch ?? fetch, options.api ?? 'https://api.airtable.com');
	// one replica at a time (null means another one is syncing)
	return db.transaction(async (tx) => {
		const [{ locked }] = await tx.execute<{ locked: boolean }>(
			sql`select pg_try_advisory_xact_lock(${LOCK_ID}) as locked`
		);
		if (!locked) return null;
		const { rows, teachers, submissions, missingEmail } = wanted ?? (await wantedRows());
		const dryRun = Boolean(options.dryRun);
		const people = await syncTable(call, PEOPLE, rows, dryRun);
		const linked = submissions.map((row) => ({ ...row, Person: people.ids.get(String(row.Person)) ?? null }));
		return {
			people: people.counts,
			teachers: (await syncTable(call, TEACHERS, teachers, dryRun)).counts,
			submissions: (await syncTable(call, SUBMISSIONS, linked, dryRun)).counts,
			missingEmail
		};
	});
}

/** a ship's Airtable record, locked once it's been sent to Unified, or null before the sync has added it */
export async function findSubmission(shipId: number): Promise<{ url: string; locked: boolean } | null> {
	if (!AIRTABLE_BASE_ID || !AIRTABLE_TOKEN) return null;
	const query = new URLSearchParams({ filterByFormula: `{${SUBMISSIONS.key}} = ${shipId}` });
	for (const name of SUBMISSIONS.lockedBy) query.append('fields[]', name);
	const call = client(AIRTABLE_BASE_ID, AIRTABLE_TOKEN, fetch, 'https://api.airtable.com');
	const { records } = (await call(SUBMISSIONS.table, { query })) as { records: AirtableRecord[] };
	if (!records[0]) return null;
	return {
		url: `https://airtable.com/${AIRTABLE_BASE_ID}/tblnglSFuU0orzv5p/viwBOjzvnqGcoPZyl/${records[0].id}`,
		locked: records.some(({ fields }) => SUBMISSIONS.lockedBy.some((name) => fields[name]))
	};
}

type SyncStatus = { at: string; result: SyncResult | null; problem: string | null } | null;
let status: SyncStatus = null;
export const lastSync = () => status;

// checks for changes often, but only talks to Airtable when the rows changed or an hour has passed
const CHECK_EVERY = 10_000;
const COMPARE_EVERY = 60 * 60 * 1000;
const RETRY_AFTER = 60_000;
let synced: { fingerprint: string; at: number } | null = null;
let waitUntil = 0;

async function check() {
	if (Date.now() < waitUntil) return;
	const wanted = await wantedRows();
	const now = fingerprint(wanted);
	if (status && synced?.fingerprint === now && Date.now() - synced.at < COMPARE_EVERY) {
		status = { ...status, at: new Date().toISOString() };
		return;
	}
	const at = new Date().toISOString();
	try {
		const result = await syncAirtable({}, wanted);
		if (!result) return;
		synced = { fingerprint: now, at: Date.now() };
		status = { at, result, problem: null };
		const { people, teachers, submissions } = result;
		if ([people, teachers, submissions].some((c) => c.created + c.updated + c.deleted)) {
			const counts = (c: Counts) => `+${c.created} ~${c.updated} -${c.deleted} =${c.unchanged}`;
			console.log(
				`airtable sync: people ${counts(people)}, teachers ${counts(teachers)}, submissions ${counts(submissions)}`
			);
		}
	} catch (problem) {
		console.error('syncing Airtable failed', problem);
		status = { at, result: null, problem: String(problem instanceof Error ? problem.message : problem) };
		waitUntil = Date.now() + RETRY_AFTER;
	}
}

let started = false;

export function startSync() {
	// only the deployed build syncs, so a local copy of the database never writes to the real base
	if (dev || started || !airtableConfigured()) return;
	started = true;
	const loop = () =>
		check()
			.catch((problem) => console.error('checking for Airtable changes failed', problem))
			.finally(() => setTimeout(loop, CHECK_EVERY).unref());
	setTimeout(loop, CHECK_EVERY).unref();
}
