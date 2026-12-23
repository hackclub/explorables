import { error } from '@sveltejs/kit';
import { MAX_THUMBNAIL_BYTES } from '#lib/project-form.ts';
import { EMBED_CHECK } from '$app/env/private';
import { checkEmbeddable } from './embed-check.ts';
import { type FullProject, getProject, isAuthor } from './projects.ts';
import { toThumbnail } from './storage.ts';

export const ownHosts = (url: URL) => [url.hostname, 'explorables.hackclub.com'];

/** null when it can't tell */
export const embeddable = (playUrl: string, url: URL) =>
	EMBED_CHECK && playUrl ? checkEmbeddable(playUrl, url) : Promise.resolve(null);

export async function readThumbnail(form: FormData) {
	const file = form.get('thumbnail');
	if (!(file instanceof File) || file.size === 0) return { image: null, problem: null };
	if (file.size > MAX_THUMBNAIL_BYTES) return { image: null, problem: 'Use an image under 20 MB.' };
	const bytes = await toThumbnail(new Uint8Array(await file.arrayBuffer()));
	if (bytes === 'animated') return { image: null, problem: 'Use a still image.' };
	if (!bytes) return { image: null, problem: 'Use an image file.' };
	return { image: { bytes, type: 'image/webp' as const }, problem: null };
}

export async function loadOwnProject(
	publicId: string,
	account: { id: string },
	isAdmin: boolean
): Promise<FullProject> {
	const project = await getProject(publicId, account.id);
	if (!project) error(404, 'No explorable here.');
	if (!isAuthor(project, account.id) && !isAdmin) error(403, "That's not your explorable.");
	return project;
}

const inReview = (project: FullProject) => Boolean(project.ship && !project.ship.decision);

/** in review and once approved, only admins change it */
export const canEditProject = (project: FullProject, account: { id: string } | null, isAdmin: boolean) =>
	Boolean(account && (isAdmin || (isAuthor(project, account.id) && !project.approved && !inReview(project))));

export async function loadEditableProject(publicId: string, account: { id: string }, isAdmin: boolean) {
	const project = await loadOwnProject(publicId, account, isAdmin);
	if (!canEditProject(project, account, isAdmin)) {
		error(403, `It's ${inReview(project) ? 'in review' : 'been approved'}, so ask an organizer to change it.`);
	}
	return project;
}
