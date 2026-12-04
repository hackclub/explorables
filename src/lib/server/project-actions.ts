import { error, fail } from '@sveltejs/kit';
import { MAX_THUMBNAIL_BYTES, type ProjectErrors, readProjectForm, validateProject } from '#lib/project-form.ts';
import { EMBED_CHECK } from '$app/env/private';
import { checkEmbeddable } from './embed-check.ts';
import { type FullProject, getProject, isAuthor, saveThumbnail } from './projects.ts';
import { sniffImage } from './storage.ts';

export const OWN_HOSTS = (url: URL) => [url.hostname, 'explorables.hackclub.com'];

/** null when it can't tell */
export const embeddable = (playUrl: string, url: URL) =>
	EMBED_CHECK && playUrl ? checkEmbeddable(playUrl, url) : Promise.resolve(null);

export async function readThumbnail(form: FormData) {
	const file = form.get('thumbnail');
	if (!(file instanceof File) || file.size === 0) return { image: null, problem: null };
	if (file.size > MAX_THUMBNAIL_BYTES) return { image: null, problem: 'Use an image under 5 MB.' };
	const bytes = new Uint8Array(await file.arrayBuffer());
	const type = sniffImage(bytes);
	if (!type) return { image: null, problem: 'Use a PNG, JPEG, WebP or GIF image.' };
	return { image: { bytes, type }, problem: null };
}

// validates the form, and on errors returns what fail() needs to redraw it
export async function readProjectSubmission(request: Request, url: URL) {
	const form = await request.formData();
	const input = readProjectForm(form);
	const ship = form.get('intent') === 'ship';
	const { values, errors } = validateProject(input, OWN_HOSTS(url), { shipping: ship });
	const thumbnail = await readThumbnail(form);
	if (thumbnail.problem) errors.thumbnail = thumbnail.problem;
	return { input, values, errors, image: thumbnail.image, ship };
}

export const invalid = (input: ReturnType<typeof readProjectForm>, errors: ProjectErrors) =>
	fail(400, { values: input, errors });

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

export { saveThumbnail };
