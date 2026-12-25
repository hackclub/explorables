import { eq } from 'drizzle-orm';
import { expect, test } from 'vitest';
import { db } from './db/index.ts';
import { projects, ships, users } from './db/schema.ts';
import { createProject, draftsBy, getProject, newestProjects, projectsBy, shipProject } from './projects.ts';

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

test('submitted projects no longer appear in drafts', async () => {
	const [user] = await db.insert(users).values({ username: 'alice' }).returning();

	const draft = await createProject(user.id, values);
	const submitted = await createProject(user.id, {
		...values,
		title: 'How sound travels'
	});

	expect(await shipProject(submitted.id, user.id, declared)).toBe(true);

	const drafts = await draftsBy(user.id);
	expect(drafts.map((project) => project.id)).toEqual([draft.id]);

	const cards = await projectsBy(user.id, { drafts: true });

	expect(cards.find((project) => project.id === draft.id)?.status).toBe('draft');
	expect(cards.find((project) => project.id === submitted.id)?.status).toBe('pending');

	expect(await projectsBy(user.id, { drafts: false })).toEqual([]);
});

test('project status follows the latest submission', async () => {
	const [user] = await db.insert(users).values({ username: 'alice' }).returning();
	const project = await createProject(user.id, values);

	const current = () => getProject(project.publicId, user.id);
	const card = async () => {
		const cards = await projectsBy(user.id, { drafts: true });
		return cards.find((item) => item.id === project.id);
	};

	expect((await current())?.status).toBe('draft');
	expect((await card())?.status).toBe('draft');

	expect(await shipProject(project.id, user.id, declared)).toBe(true);
	expect((await current())?.status).toBe('pending');
	expect((await card())?.status).toBe('pending');

	const first = (await current())?.ship;
	if (!first) throw new Error('Missing submission');

	await db.update(ships).set({ decision: 'sent_back' }).where(eq(ships.id, first.id));

	expect((await current())?.status).toBe('sent_back');
	expect((await card())?.status).toBe('sent_back');
	expect(await draftsBy(user.id)).toEqual([]);

	expect(await shipProject(project.id, user.id, declared)).toBe(true);
	expect((await current())?.status).toBe('pending');
	expect((await card())?.status).toBe('pending');

	const latest = (await current())?.ship;
	if (!latest) throw new Error('Missing submission');

	expect(latest.id).not.toBe(first.id);

	await db.transaction(async (tx) => {
		await tx.update(ships).set({ decision: 'approved' }).where(eq(ships.id, latest.id));
		await tx.update(projects).set({ approvedAt: new Date() }).where(eq(projects.id, project.id));
	});

	expect((await current())?.status).toBe('approved');
	expect((await card())?.status).toBe('approved');

	const cards = await projectsBy(user.id, { drafts: false });
	expect(cards.map((project) => project.status)).toEqual(['approved']);

	await db.transaction(async (tx) => {
		await tx.update(ships).set({ decision: null }).where(eq(ships.id, latest.id));
		await tx.update(projects).set({ approvedAt: null }).where(eq(projects.id, project.id));
	});

	expect((await current())?.status).toBe('pending');
	expect((await card())?.status).toBe('pending');
});

test('published examples do not require a submission', async () => {
	const [project] = await db
		.insert(projects)
		.values({
			publicId: 'example-project',
			title: 'Example project',
			exampleBy: 'Example author',
			approvedAt: new Date()
		})
		.returning();

	expect((await getProject(project.publicId, null))?.status).toBe('approved');

	const cards = await newestProjects();
	const example = cards.find((card) => card.id === project.id);

	expect(example?.status).toBe('approved');
	expect(example?.exampleBy).toBe('Example author');
});
