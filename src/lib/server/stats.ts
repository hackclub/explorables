import { sql } from 'drizzle-orm';
import { db } from './db/index.ts';

const TIME_ZONE = 'America/New_York';

export async function refStats(ref: string) {
	const [[counts], days] = await Promise.all([
		db.execute<{ total: number; referred: number; withProject: number }>(sql`
			select count(*)::int as total,
				(count(*) filter (where ref = ${ref}))::int as referred,
				(count(*) filter (where ref = ${ref} and has_project))::int as "withProject"
			from stats.signups`),
		db.execute<{ day: string; signups: number }>(sql`
			with referred as (
				select (created_at at time zone ${TIME_ZONE})::date as day from stats.signups where ref = ${ref}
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
