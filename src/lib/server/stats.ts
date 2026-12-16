import { sql } from 'drizzle-orm';
import { db } from './db/index.ts';

const TIME_ZONE = 'America/New_York';

/** signups credited to a source group (see source_group in the migrations), like CodeAI for Hour of AI */
export async function sourceStats(group: string) {
	const [[counts], days] = await Promise.all([
		db.execute<{ total: number; referred: number; withProject: number }>(sql`
			select count(*)::int as total,
				(count(*) filter (where source_group = ${group}))::int as referred,
				(count(*) filter (where source_group = ${group} and has_project))::int as "withProject"
			from stats.people`),
		db.execute<{ day: string; signups: number }>(sql`
			with referred as (
				select (created_at at time zone ${TIME_ZONE})::date as day from stats.people where source_group = ${group}
			)
			select to_char(day, 'YYYY-MM-DD') as day, (select count(*) from referred r where r.day = d.day)::int as signups
			from generate_series(
				(select min(day) from referred),
				(now() at time zone ${TIME_ZONE})::date,
				interval '1 day'
			) as d(day)`)
	]);
	return { ...counts, days };
}
