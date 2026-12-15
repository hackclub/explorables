import { sql } from 'drizzle-orm';
import { dev } from '$app/env';
import { AIRTABLE_BASE_ID, AIRTABLE_TOKEN, SITE_ORIGIN } from '$app/env/private';
import { db } from './db/index.ts';

// the sync owns these tables and these columns; it never touches any other column
type Kind = 'text' | 'date' | 'number';
type Value = string | number | null;
type Row = Record<string, Value>;

export const PEOPLE = {
	table: 'People',
	columns: {
		Email: 'text',
		'First Name': 'text',
		'Last Name': 'text',
		Username: 'text',
		'Slack ID': 'text',
		Ref: 'text',
		'Draft URL': 'text',
		'Play Link Added At': 'date',
		'Source Link Added At': 'date',
		'Screenshot Added At': 'date',
		'Description Added At': 'date',
		'RSVP At': 'date',
		'Account Created At': 'date',
		'Welcomed At': 'date',
		'First Shipped At': 'date',
		'Pioneer At': 'date',
		'Tokens Earned': 'number'
	}
} as const satisfies { table: string; columns: Record<string, Kind> };

export const TEACHERS = {
	table: 'Teachers',
	columns: {
		Email: 'text',
		'First Name': 'text',
		'Last Name': 'text',
		School: 'text',
		Role: 'text',
		Ref: 'text',
		'Workshop Signup At': 'date'
	}
} as const satisfies { table: string; columns: Record<string, Kind> };

type Table = typeof PEOPLE | typeof TEACHERS;

const SITE = SITE_ORIGIN ?? 'https://explorables.hackclub.com';
const LOCK_ID = 727_000_002;

// airtable keeps date-times to the second
const date = (value: Date | string | null) => {
	if (!value) return null;
	const time = new Date(value).getTime();
	return new Date(time - (time % 1000)).toISOString();
};
const text = (value: string | null | undefined) => value?.trim() || null;

type AccountRow = {
	hca_sub: string;
	email: string | null;
	first_name: string | null;
	last_name: string | null;
	username: string | null;
	slack_id: string | null;
	ref: string | null;
	created_at: Date;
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
type RsvpRow = { hca_sub: string | null; email: string; first_name: string; ref: string | null; created_at: Date };

export async function peopleRows(): Promise<{ rows: Row[]; missingEmail: string[] }> {
	const [accounts, rsvps] = await Promise.all([
		db.execute<AccountRow>(sql`
			select u.hca_sub, u.email, u.first_name, u.last_name, u.username, u.slack_id, u.ref, u.created_at, u.welcomed_at,
				u.pioneer_at, d.public_id as draft, d.play_url_added_at, d.source_url_added_at, d.thumbnail_added_at,
				d.description_added_at,
				(select min(p.shipped_at) from projects p join project_authors pa on pa.project_id = p.id
					where pa.user_id = u.id and p.example_by is null) as first_shipped_at,
				(select coalesce(sum(p.tokens), 0)::int from projects p join project_authors pa on pa.project_id = p.id
					where pa.user_id = u.id and p.reviewed_at is not null and p.tokens is not null) as tokens
			from users u
			left join lateral (
				select p.* from projects p join project_authors pa on pa.project_id = p.id
				where pa.user_id = u.id and p.shipped_at is null order by p.created_at desc limit 1
			) d on true
			order by u.created_at`),
		db.execute<RsvpRow>(sql`
			select hca_sub, email, first_name, ref, created_at from signups
			where not excluded_from_stats
			order by created_at`)
	]);

	const missingEmail = accounts
		.filter((account) => !account.email)
		.map((account) => account.slack_id ?? account.hca_sub);
	const bySub = new Map(accounts.map((account) => [account.hca_sub, account]));
	const byEmail = new Map<string, AccountRow>();
	for (const account of accounts) {
		const email = account.email?.toLowerCase();
		if (email && !byEmail.has(email)) byEmail.set(email, account);
	}

	const rsvpOf = new Map<AccountRow, RsvpRow>();
	const rows = new Map<string, Row>();
	for (const rsvp of rsvps) {
		const account = (rsvp.hca_sub && bySub.get(rsvp.hca_sub)) || byEmail.get(rsvp.email.toLowerCase());
		if (account?.email && !rsvpOf.has(account)) {
			rsvpOf.set(account, rsvp);
			continue;
		}
		const email = rsvp.email.toLowerCase();
		if (rows.has(email)) continue;
		rows.set(email, {
			Email: email,
			'First Name': text(rsvp.first_name),
			'Last Name': null,
			Username: null,
			'Slack ID': null,
			Ref: text(rsvp.ref)?.toLowerCase() ?? null,
			'Draft URL': null,
			'Play Link Added At': null,
			'Source Link Added At': null,
			'Screenshot Added At': null,
			'Description Added At': null,
			'RSVP At': date(rsvp.created_at),
			'Account Created At': null,
			'Welcomed At': null,
			'First Shipped At': null,
			'Pioneer At': null,
			'Tokens Earned': 0
		});
	}

	for (const account of byEmail.values()) {
		const email = (account.email as string).toLowerCase();
		const rsvp = rsvpOf.get(account);
		// credited to whichever record gave us the email first, as in stats.people
		const ref = rsvp && rsvp.created_at <= account.created_at ? rsvp.ref : account.ref;
		rows.set(email, {
			Email: email,
			'First Name': text(account.first_name) ?? text(rsvp?.first_name),
			'Last Name': text(account.last_name),
			Username: account.username,
			'Slack ID': account.slack_id,
			Ref: text(ref)?.toLowerCase() ?? null,
			'Draft URL': account.draft ? `${SITE}/projects/${account.draft}` : null,
			'Play Link Added At': date(account.play_url_added_at),
			'Source Link Added At': date(account.source_url_added_at),
			'Screenshot Added At': date(account.thumbnail_added_at),
			'Description Added At': date(account.description_added_at),
			'RSVP At': date(rsvp?.created_at ?? null),
			'Account Created At': date(account.created_at),
			'Welcomed At': date(account.welcomed_at),
			'First Shipped At': date(account.first_shipped_at),
			'Pioneer At': date(account.pioneer_at),
			'Tokens Earned': account.tokens
		});
	}
	return { rows: [...rows.values()], missingEmail };
}

export async function teacherRows(): Promise<Row[]> {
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

type Fetch = typeof fetch;
type AirtableRecord = { id: string; fields: Record<string, unknown> };
export type Counts = { created: number; updated: number; deleted: number; unchanged: number };
export type SyncResult = { people: Counts; teachers: Counts; missingEmail: string[] };

const normalize = (kind: Kind, value: unknown): Value => {
	if (value === undefined || value === null || value === '') return null;
	if (kind === 'date') return date(String(value));
	if (kind === 'number') return Number(value);
	return String(value);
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
	{ table, columns }: Table,
	rows: Row[],
	dryRun: boolean
): Promise<Counts> {
	const names = Object.keys(columns) as (keyof typeof columns)[];
	const existing: AirtableRecord[] = [];
	let offset: string | undefined;
	do {
		const query = new URLSearchParams({ pageSize: '100' });
		for (const name of names) query.append('fields[]', name);
		if (offset) query.set('offset', offset);
		const page = (await call(table, { query })) as { records: AirtableRecord[]; offset?: string };
		existing.push(...page.records);
		offset = page.offset;
	} while (offset);

	const wanted = new Map(rows.map((row) => [String(row.Email), row]));
	const seen = new Set<string>();
	const updates: { id: string; fields: Row }[] = [];
	const deletes: string[] = [];
	let unchanged = 0;
	for (const record of existing) {
		const email = String(record.fields.Email ?? '')
			.trim()
			.toLowerCase();
		const row = wanted.get(email);
		if (!row || seen.has(email)) {
			deletes.push(record.id);
			continue;
		}
		seen.add(email);
		const changed = Object.fromEntries(
			names
				.filter((name) => normalize(columns[name], record.fields[name]) !== normalize(columns[name], row[name]))
				.map((name) => [name, row[name]])
		);
		if (Object.keys(changed).length) updates.push({ id: record.id, fields: changed });
		else unchanged++;
	}
	const creates = rows.filter((row) => !seen.has(String(row.Email)));
	const counts = { created: creates.length, updated: updates.length, deleted: deletes.length, unchanged };
	if (dryRun) return counts;
	// a wrong base or a local database would otherwise wipe the real rows
	if (existing.length >= 20 && deletes.length > existing.length / 4) {
		throw new Error(`Refusing to delete ${deletes.length} of ${existing.length} rows in ${table}.`);
	}

	for (const batch of chunks(creates))
		await call(table, { method: 'POST', body: { records: batch.map((fields) => ({ fields })) } });
	for (const batch of chunks(updates)) await call(table, { method: 'PATCH', body: { records: batch } });
	for (const batch of chunks(deletes)) {
		const query = new URLSearchParams();
		for (const id of batch) query.append('records[]', id);
		await call(table, { method: 'DELETE', query });
	}
	return counts;
}

export const airtableConfigured = () => Boolean(AIRTABLE_TOKEN && AIRTABLE_BASE_ID);

export async function syncAirtable(
	options: { fetch?: Fetch; baseId?: string; token?: string; api?: string; dryRun?: boolean } = {}
): Promise<SyncResult | null> {
	const baseId = options.baseId ?? AIRTABLE_BASE_ID;
	const token = options.token ?? AIRTABLE_TOKEN;
	if (!baseId || !token) throw new Error('Airtable is not set up.');
	const call = client(baseId, token, options.fetch ?? fetch, options.api ?? 'https://api.airtable.com');
	// one replica at a time; null means another one is syncing
	return db.transaction(async (tx) => {
		const [{ locked }] = await tx.execute<{ locked: boolean }>(
			sql`select pg_try_advisory_xact_lock(${LOCK_ID}) as locked`
		);
		if (!locked) return null;
		const [{ rows, missingEmail }, teachers] = await Promise.all([peopleRows(), teacherRows()]);
		return {
			people: await syncTable(call, PEOPLE, rows, Boolean(options.dryRun)),
			teachers: await syncTable(call, TEACHERS, teachers, Boolean(options.dryRun)),
			missingEmail
		};
	});
}

export type SyncStatus = { at: string; dryRun: boolean; result: SyncResult | null; problem: string | null } | null;
let status: SyncStatus = null;
export const lastSync = () => status;

export async function runSync(dryRun = false) {
	const at = new Date().toISOString();
	try {
		const result = await syncAirtable({ dryRun });
		if (result) {
			status = { at, dryRun, result, problem: null };
			const counts = (c: Counts) => `+${c.created} ~${c.updated} -${c.deleted} =${c.unchanged}`;
			console.log(
				`airtable ${dryRun ? 'dry run' : 'sync'}: people ${counts(result.people)}, teachers ${counts(result.teachers)}`
			);
		}
	} catch (problem) {
		console.error('syncing Airtable failed', problem);
		status = { at, dryRun, result: null, problem: String(problem instanceof Error ? problem.message : problem) };
	}
	return status;
}

const EVERY = 5 * 60 * 1000;
let timer: ReturnType<typeof setInterval> | undefined;

export function startSync() {
	// only the deployed build syncs on its own; locally, use Sync now
	if (dev || timer || !airtableConfigured()) return;
	setTimeout(() => runSync(), 30_000).unref();
	timer = setInterval(() => runSync(), EVERY);
	timer.unref();
}
