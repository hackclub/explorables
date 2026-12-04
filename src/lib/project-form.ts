export const PROJECT_MAX = { title: 80, description: 2000, play_url: 500, source_url: 500, tags: 200 } as const;
export const MAX_TAGS = 5;
export const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024;
/** offered until enough real tags exist to suggest instead */
export const STARTER_TAGS = [
	'physics',
	'math',
	'biology',
	'chemistry',
	'economics',
	'music',
	'art',
	'history',
	'geography',
	'programming',
	'games',
	'language'
];
export type ProjectField = 'title' | 'description' | 'play_url' | 'source_url' | 'tags' | 'thumbnail';
export type ProjectErrors = Partial<Record<ProjectField, string>>;
export type ProjectInput = {
	title: string;
	description: string;
	play_url: string;
	source_url: string;
	tags: string;
};
export type ProjectValues = {
	title: string;
	description: string;
	playUrl: string;
	sourceUrl: string;
	tags: string[];
};

const text = (value: FormDataEntryValue | null) => (typeof value === 'string' ? value.trim() : '');

export const readProjectForm = (form: FormData): ProjectInput => ({
	title: text(form.get('title')),
	description: text(form.get('description')).replace(/\r\n/g, '\n'),
	play_url: text(form.get('play_url')),
	source_url: text(form.get('source_url')),
	tags: [text(form.get('tags')), text(form.get('tags_text'))].filter(Boolean).join(', ')
});

export const parseTags = (value: string) => [
	...new Set(
		value
			.split(',')
			.map((tag) => tag.trim().toLowerCase().replace(/^#/, '').replace(/\s+/g, '-'))
			.filter(Boolean)
	)
];

// an https page somewhere other than this site, which can't be framed safely
function httpsUrl(value: string, ownHosts: string[]): URL | 'invalid' | 'own' {
	const url = URL.parse(value);
	if (url?.protocol !== 'https:' || !url.hostname.includes('.')) return 'invalid';
	if (ownHosts.includes(url.hostname)) return 'own';
	return url;
}

/** a draft needs only a title; shipping also needs the play and source links */
export function validateProject(
	input: ProjectInput,
	ownHosts: string[],
	{ shipping }: { shipping: boolean }
): { values: ProjectValues; errors: ProjectErrors } {
	const errors: ProjectErrors = {};
	const add = (field: ProjectField, message: string) => {
		errors[field] ??= message;
	};
	for (const [field, max] of Object.entries(PROJECT_MAX) as [keyof typeof PROJECT_MAX, number][]) {
		if (input[field].length > max) add(field, `Too long (max ${max} characters).`);
	}
	if (!input.title) add('title', 'Give your explorable a title.');

	const play = input.play_url ? httpsUrl(input.play_url, ownHosts) : null;
	if (!input.play_url && shipping) add('play_url', 'Add the link where your explorable runs.');
	else if (play === 'own') add('play_url', 'Link to where your explorable is hosted, not this site.');
	else if (play === 'invalid') add('play_url', 'Use a full https:// link, like https://you.github.io/project.');

	const source = input.source_url ? httpsUrl(input.source_url, []) : null;
	if (!input.source_url && shipping) add('source_url', 'Add the link to your source code.');
	else if (source === 'invalid') add('source_url', 'Use a full https:// link, like https://github.com/you/project.');

	const tags = parseTags(input.tags);
	if (tags.length > MAX_TAGS) add('tags', `Use at most ${MAX_TAGS} tags.`);
	else if (tags.some((tag) => tag.length > 24)) add('tags', 'Keep each tag under 24 characters.');

	return {
		values: {
			title: input.title,
			description: input.description,
			playUrl: play instanceof URL ? play.href : input.play_url,
			sourceUrl: source instanceof URL ? source.href : input.source_url,
			tags
		},
		errors
	};
}
