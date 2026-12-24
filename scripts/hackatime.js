// node --env-file=.env --env-file=.env.hackatime scripts/hackatime.js [project id] [hackatime project]...
// alone it links everyone on hackatime by slack id. with a project it links its authors, then lists their projects in the window or saves the named ones' time on the latest ship
import postgres from 'postgres';

const { DATABASE_URL, HACKATIME_ADMIN_KEY } = process.env;
const [publicId, ...names] = process.argv.slice(2);
if (!DATABASE_URL || !HACKATIME_ADMIN_KEY) {
	console.error('hackatime: needs DATABASE_URL and HACKATIME_ADMIN_KEY');
	process.exit(1);
}

const sql = postgres(DATABASE_URL, { max: 1, onnotice: () => {} });

async function hackatime(path, query) {
	const url = new URL(path, 'https://hackatime.hackclub.com');
	for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
	const response = await fetch(url, { headers: { Authorization: `Bearer ${HACKATIME_ADMIN_KEY}` } });
	if (!response.ok)
		throw Object.assign(new Error(`${path}: ${response.status} ${await response.text()}`), { status: response.status });
	return response.json();
}

// too many lookups of people hackatime doesn't have block every request for 10 minutes, so shippers go first and later runs reach the rest
async function linkPeople() {
	const people = await sql`
		select u.id, u.slack_id from users u where u.slack_id is not null and u.hackatime_id is null
			and (${publicId ?? null}::text is null or exists (select 1 from project_authors pa
				join projects p on p.id = pa.project_id where pa.user_id = u.id and p.public_id = ${publicId ?? null}))
		order by exists (select 1 from project_authors pa join ships s on s.project_id = pa.project_id
			where pa.user_id = u.id) desc, random()`;
	let linked = 0;
	let checked = 0;
	for (const person of people) {
		try {
			const { user_id } = await hackatime(`/api/v1/users/lookup_slack_uid/${person.slack_id}`, {});
			await sql`update users set hackatime_id = ${user_id} where id = ${person.id}`;
			linked++;
		} catch (error) {
			if (error.status === 429) break;
			if (error.status !== 404) throw error;
		}
		checked++;
	}
	console.log(
		`linked ${linked}, checked ${checked} of ${people.length} ${publicId ? 'authors' : 'people'} without a Hackatime ID`
	);
}

async function shipTime() {
	const [ship] = await sql`
		select s.id, s.created_at as shipped
		from ships s join projects p on p.id = s.project_id
		where p.public_id = ${publicId} order by s.created_at desc, s.id desc limit 1`;
	if (!ship) throw new Error(`no ship for ${publicId}`);
	const authors = await sql`
		select u.username, u.hackatime_id as id from project_authors pa join users u on u.id = pa.user_id
		join projects p on p.id = pa.project_id where p.public_id = ${publicId}`;
	// projects count from when the challenge opened, since a draft is often made long after the work starts
	const window = {
		start_date: '2026-12-07',
		end_date: ship.shipped.toISOString().slice(0, 10)
	};

	let seconds = 0;
	for (const author of authors) {
		const { id } = author;
		if (!id) {
			console.log(`${author.username}: not on Hackatime`);
			continue;
		}
		if (!names.length) {
			const { projects } = await hackatime('/api/admin/v1/user/projects', { id, ...window });
			console.log(`${author.username} (${window.start_date} to ${window.end_date}):`);
			for (const p of projects) console.log(`  ${(p.total_duration / 3600).toFixed(1)} h  ${p.name}`);
			continue;
		}
		const time = await hackatime('/api/admin/v1/user/project_time', { id, projects: names.join(','), ...window });
		console.log(
			`${author.username}: ${(time.total_seconds / 3600).toFixed(1)} h (ai ${(time.ai_seconds / 3600).toFixed(1)} h)`
		);
		seconds += time.total_seconds;
	}
	if (names.length) {
		await sql`update ships set hackatime_projects = ${names}, hackatime_seconds = ${seconds}, hackatime_at = now()
			where id = ${ship.id}`;
		console.log(`saved ${(seconds / 3600).toFixed(1)} h on ship ${ship.id}`);
	}
}

try {
	await linkPeople();
	if (publicId) await shipTime();
} catch (error) {
	console.error('hackatime:', error.message);
	process.exitCode = 1;
} finally {
	await sql.end();
}
