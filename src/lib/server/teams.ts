import { sql } from 'drizzle-orm';
import { db } from './db/index.ts';
import { newInviteCode } from './public-id.ts';

export const TEAM_MAX = 3;

// the team is settled once it ships, even while it waits for review
const LOCKED = sql`(p.approved_at is not null or exists (select 1 from ships s where s.project_id = p.id))`;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** the draft's invite code, made on first ask */
export async function inviteCodeFor(projectId: number) {
	const [row] = await db.execute<{ invite_code: string }>(sql`
		update projects p set invite_code = coalesce(invite_code, ${newInviteCode()})
		where id = ${projectId} and not ${LOCKED}
		returning invite_code`);
	return row?.invite_code ?? null;
}

/** a leaked link stops working */
export async function resetInvite(projectId: number) {
	await db.execute(sql`update projects set invite_code = ${newInviteCode()} where id = ${projectId}`);
}

export async function invitation(code: string) {
	const [row] = await db.execute<{
		id: number;
		public_id: string;
		title: string;
		shipped: boolean;
		members: { id: string; username: string; slackId: string | null }[];
	}>(sql`
		select p.id, p.public_id, p.title, ${LOCKED} as shipped,
			coalesce((select json_agg(json_build_object('id', u.id, 'username', u.username, 'slackId', u.slack_id)
				order by u.id = p.created_by desc, pa.position, pa.created_at)
				from project_authors pa join users u on u.id = pa.user_id where pa.project_id = p.id), '[]') as members
		from projects p where p.invite_code = ${code}`);
	return row ? { ...row, publicId: row.public_id } : null;
}

// locks the project so two joins can't both take the last seat
async function lockDraft(tx: Tx, projectId: number) {
	const [row] = await tx.execute<{ shipped: boolean; created_by: string | null; n: number }>(sql`
		select ${LOCKED} as shipped, p.created_by,
			(select count(*)::int from project_authors where project_id = ${projectId}) as n
		from projects p where p.id = ${projectId} for update`);
	return row;
}

export async function joinTeam(code: string, userId: string) {
	return db.transaction(async (tx) => {
		const [project] = await tx.execute<{ id: number }>(sql`select id from projects where invite_code = ${code}`);
		if (!project) return 'missing';
		const draft = await lockDraft(tx, project.id);
		if (!draft) return 'missing';
		const [member] = await tx.execute(
			sql`select 1 from project_authors where project_id = ${project.id} and user_id = ${userId}`
		);
		if (member) return 'member';
		if (draft.shipped) return 'shipped';
		if (draft.n >= TEAM_MAX) return 'full';
		await tx.execute(sql`
			insert into project_authors (project_id, user_id, position)
			values (${project.id}, ${userId}, (select coalesce(max(position), 0) + 1 from project_authors where project_id = ${project.id}))`);
		return 'joined';
	});
}

/** the last one can't leave, and a leaving creator hands the role to whoever joined next */
export async function leaveTeam(projectId: number, userId: string) {
	return db.transaction(async (tx) => {
		const draft = await lockDraft(tx, projectId);
		if (!draft || draft.shipped) return 'shipped';
		if (draft.n <= 1) return 'alone';
		await tx.execute(sql`delete from project_authors where project_id = ${projectId} and user_id = ${userId}`);
		if (draft.created_by === userId) {
			await tx.execute(sql`
				update projects set created_by = (
					select user_id from project_authors where project_id = ${projectId} order by position, created_at limit 1
				) where id = ${projectId}`);
		}
		return 'left';
	});
}

export async function removeFromTeam(projectId: number, memberId: string) {
	return db.transaction(async (tx) => {
		const draft = await lockDraft(tx, projectId);
		if (!draft || draft.shipped) return 'shipped';
		if (draft.created_by === memberId) return 'creator';
		await tx.execute(sql`delete from project_authors where project_id = ${projectId} and user_id = ${memberId}`);
		return 'removed';
	});
}
