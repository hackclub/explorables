import { eq, sql } from 'drizzle-orm';
import { db } from './db/index.ts';
import { prizeClaims, projectAuthors, projects, ships, users } from './db/schema.ts';
import { newPublicId } from './public-id.ts';

/** deletes the platform account and the projects only it wrote; the login stays, so /welcome runs again */
export async function resetAccount(userId: string) {
	await db.transaction(async (tx) => {
		await tx.execute(sql`
			delete from projects p where exists (select 1 from project_authors pa where pa.project_id = p.id and pa.user_id = ${userId})
				and not exists (select 1 from project_authors pa where pa.project_id = p.id and pa.user_id <> ${userId})`);
		await tx.delete(users).where(eq(users.id, userId));
	});
}

/** tokens come from approved ships, so this adds a shipped project approved for them */
export async function grantTokens(userId: string, tokens: number) {
	await db.transaction(async (tx) => {
		const [project] = await tx
			.insert(projects)
			.values({
				publicId: newPublicId(),
				title: `Dev tokens (${tokens})`,
				shippedAt: new Date()
			})
			.returning({ id: projects.id });
		await tx.insert(projectAuthors).values({ projectId: project.id, userId });
		await tx.insert(ships).values({
			projectId: project.id,
			shippedBy: userId,
			decision: 'approved',
			tokens,
			reviewedAt: new Date()
		});
	});
}

export const clearClaims = (userId: string) => db.delete(prizeClaims).where(eq(prizeClaims.userId, userId));
