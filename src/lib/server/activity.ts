import { sql } from 'drizzle-orm';
import { db } from './db/index.ts';

const easternDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' });
let today = '';
const seen = new Set<string>();

/** records that this login was on the site today (Eastern), touching the database once a day per person */
export function noteActive(hcaSub: string) {
	const day = easternDay.format(new Date());
	if (day !== today) {
		today = day;
		seen.clear();
	}
	if (seen.has(hcaSub)) return;
	seen.add(hcaSub);
	db.execute(sql`
		insert into user_days (user_id, day)
		select id, ${day}::date from users where hca_sub = ${hcaSub}
		on conflict do nothing`).catch((error) => {
		seen.delete(hcaSub);
		console.error('recording an active day failed', error);
	});
}
