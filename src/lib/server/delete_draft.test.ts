import { eq } from 'drizzle-orm';
import { expect, test } from 'vitest';
import { db } from './db/index.ts';
import { projectAuthors, projectFlags, projects, reviewNotes, ships, users } from './db/schema.ts';
import { createProject, deleteDraft, getProject, shipProject } from './projects.ts';
import { inviteCodeFor, joinTeam } from './teams.ts';

const values = {
	title: 'How shadows work',
	description: '',
	inspiration: '',
	playUrl: '',
	sourceUrl: '',
	tags: [],
	embed: true
};

const declared = {
	hoursSpent: 1,
	aiDeclaration: '',
	comments: null
};

async function makeDraft() {
	const [user] = await db.insert(users).values({ username: 'alice' }).returning();
	const project = await createProject(user.id, values);

	return { user, project };
}

test('an owner can delete their unsubmitted draft', async () => {
	const { user, project } = await makeDraft();

	expect((await getProject(project.publicId, user.id))?.canDeleteDraft).toBe(true);
	expect(await deleteDraft(project.publicId, user.id)).toBe(true);
	expect(await getProject(project.publicId, user.id)).toBeNull();

	const authors = await db.select().from(projectAuthors).where(eq(projectAuthors.projectId, project.id));

	expect(authors).toHaveLength(0);
});

test('another user cannot delete a draft', async () => {
	const { user, project } = await makeDraft();
	const [other] = await db.insert(users).values({ username: 'bob' }).returning();

	expect((await getProject(project.publicId, other.id))?.canDeleteDraft).toBe(false);
	expect(await deleteDraft(project.publicId, other.id)).toBe(false);
	expect(await getProject(project.publicId, user.id)).not.toBeNull();
});

test('submitted projects cannot be deleted', async () => {
	const { user, project } = await makeDraft();

	expect(await shipProject(project.id, user.id, declared)).toBe(true);

	expect((await getProject(project.publicId, user.id))?.canDeleteDraft).toBe(false);
	expect(await deleteDraft(project.publicId, user.id)).toBe(false);
});

test('sent-back projects cannot be deleted', async () => {
	const { user, project } = await makeDraft();

	await shipProject(project.id, user.id, declared);

	await db.update(ships).set({ decision: 'sent_back' }).where(eq(ships.projectId, project.id));

	expect((await getProject(project.publicId, user.id))?.canDeleteDraft).toBe(false);
	expect(await deleteDraft(project.publicId, user.id)).toBe(false);
});

test('approved projects cannot be deleted', async () => {
	const { user, project } = await makeDraft();

	await db.update(projects).set({ approvedAt: new Date() }).where(eq(projects.id, project.id));

	expect((await getProject(project.publicId, user.id))?.canDeleteDraft).toBe(false);
	expect(await deleteDraft(project.publicId, user.id)).toBe(false);
});

test('shared drafts cannot be deleted', async () => {
	const { user, project } = await makeDraft();
	const [teammate] = await db.insert(users).values({ username: 'bob' }).returning();

	await db.insert(projectAuthors).values({
		projectId: project.id,
		userId: teammate.id
	});

	expect((await getProject(project.publicId, user.id))?.canDeleteDraft).toBe(false);
	expect(await deleteDraft(project.publicId, user.id)).toBe(false);
	expect(await deleteDraft(project.publicId, teammate.id)).toBe(false);
});

test('drafts with moderation flags cannot be deleted', async () => {
	const { user, project } = await makeDraft();

	await db.insert(projectFlags).values({
		projectId: project.id,
		flag: 'test'
	});

	expect(await deleteDraft(project.publicId, user.id)).toBe(false);
});

test('drafts with review notes cannot be deleted', async () => {
	const { user, project } = await makeDraft();

	await db.insert(reviewNotes).values({
		projectId: project.id,
		text: 'Reviewer note'
	});

	expect(await deleteDraft(project.publicId, user.id)).toBe(false);
});

test('shipping and deleting cannot both succeed', async () => {
	const { user, project } = await makeDraft();

	const [shipped, deleted] = await Promise.all([
		shipProject(project.id, user.id, declared),
		deleteDraft(project.publicId, user.id)
	]);

	expect(shipped).not.toBe(deleted);
});

test('joining and deleting cannot both succeed', async () => {
	const { user, project } = await makeDraft();
	const [teammate] = await db.insert(users).values({ username: 'bob' }).returning();

	const code = await inviteCodeFor(project.id);
	if (!code) throw new Error('Missing invite code');

	const [joined, deleted] = await Promise.all([joinTeam(code, teammate.id), deleteDraft(project.publicId, user.id)]);

	if (deleted) {
		expect(joined).toBe('missing');
	} else {
		expect(joined).toBe('joined');
	}
});

test('deleting an already deleted draft returns false', async () => {
	const { user, project } = await makeDraft();

	expect(await deleteDraft(project.publicId, user.id)).toBe(true);
	expect(await deleteDraft(project.publicId, user.id)).toBe(false);
});
