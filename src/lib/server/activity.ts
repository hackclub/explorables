import { sql } from 'drizzle-orm';
import { db } from './db/index.ts';

const easternDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' });
const EVERY = 5 * 60 * 1000;
let today = '';
const written = new Map<string, number>();

/** sets users.last_active_at and the eastern user_days row, at most once per EVERY per person, and says if it did */
export function noteActive(hcaSub: string): boolean {
	const now = Date.now();
	const day = easternDay.format(now);
	if (day !== today) {
		today = day;
		written.clear();
	}
	if (now - (written.get(hcaSub) ?? 0) < EVERY) return false;
	written.set(hcaSub, now);
	db.execute(sql`
		with seen as (update users set last_active_at = now() where hca_sub = ${hcaSub} returning id)
		insert into user_days (user_id, day) select id, ${day}::date from seen
		on conflict do nothing`).catch((error) => {
		written.delete(hcaSub);
		console.error('recording activity failed', error);
	});
	return true;
}
