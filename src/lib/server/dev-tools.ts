import { eq, sql } from 'drizzle-orm';
import { db } from './db/index.ts';
import { prizeClaims, projectAuthors, projects, users } from './db/schema.ts';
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

/** tokens come from reviewed projects, so this adds a reviewed draft worth them */
export async function grantTokens(userId: string, tokens: number) {
	await db.transaction(async (tx) => {
		const [project] = await tx
			.insert(projects)
			.values({
				publicId: newPublicId(),
				title: `Dev tokens (${tokens})`,
				reviewedAt: new Date(),
				reviewedBy: 'dev',
				tokens
			})
			.returning({ id: projects.id });
		await tx.insert(projectAuthors).values({ projectId: project.id, userId });
	});
}

export const clearClaims = (userId: string) => db.delete(prizeClaims).where(eq(prizeClaims.userId, userId));
