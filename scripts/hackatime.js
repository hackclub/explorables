// node --env-file=.env --env-file=.env.hackatime scripts/hackatime.js <project id> [hackatime project]...
// with no hackatime projects it lists each author's projects in the window, otherwise it saves their time on the latest ship
import postgres from 'postgres';

const { DATABASE_URL, HACKATIME_ADMIN_KEY } = process.env;
const [publicId, ...names] = process.argv.slice(2);
if (!DATABASE_URL || !HACKATIME_ADMIN_KEY || !publicId) {
	console.error('hackatime: needs DATABASE_URL, HACKATIME_ADMIN_KEY and a project id');
	process.exit(1);
}

const sql = postgres(DATABASE_URL, { max: 1, onnotice: () => {} });

async function hackatime(path, query) {
	const url = new URL(path, 'https://hackatime.hackclub.com');
	for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
	const response = await fetch(url, { headers: { Authorization: `Bearer ${HACKATIME_ADMIN_KEY}` } });
	if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`);
	return response.json();
}

try {
	const [ship] = await sql`
		select s.id, s.created_at as shipped
		from ships s join projects p on p.id = s.project_id
		where p.public_id = ${publicId} order by s.created_at desc, s.id desc limit 1`;
	if (!ship) throw new Error(`no ship for ${publicId}`);
	const authors = await sql`
		select u.username, u.slack_id from project_authors pa join users u on u.id = pa.user_id
		join projects p on p.id = pa.project_id where p.public_id = ${publicId}`;
	// projects count from when the challenge opened, since a draft is often made long after the work starts
	const window = {
		start_date: '2026-12-07',
		end_date: ship.shipped.toISOString().slice(0, 10)
	};

	let seconds = 0;
	for (const author of authors) {
		if (!author.slack_id) continue;
		const { user_id: id } = await hackatime(`/api/v1/users/lookup_slack_uid/${author.slack_id}`, {}).catch(() => ({}));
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
} catch (error) {
	console.error('hackatime:', error.message);
	process.exitCode = 1;
} finally {
	await sql.end();
}
