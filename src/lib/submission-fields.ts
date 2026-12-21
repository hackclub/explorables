// lines are HTML
export const SUBMISSION_FIELDS = {
	title: { label: 'Title', lines: ['The name of your explorable.'] },
	play_url: {
		label: 'Play link',
		lines: [
			'The live link to your explorable. Anyone should be able to open it, with no login.',
			'Most people use <a href="https://docs.github.com/en/pages/quickstart" target="_blank" rel="noopener">GitHub Pages</a> or Vercel.'
		]
	},
	source_url: {
		label: 'Source link',
		lines: [
			'A link to your public, open source repo, usually on GitHub.',
			'See <a href="/submission-guidelines#code">Your code</a> for what it needs.'
		]
	},
	description: { label: 'Description', lines: ['A sentence or two on what your explorable is about.'] },
	inspiration: {
		label: 'Inspiration',
		lines: [
			"How'd you get into this topic? Maybe you watched a video about it, or it's something you've been wondering about. It's perfectly okay if you were just looking for a topic and found one somewhere."
		]
	},
	thumbnail: { label: 'Thumbnail', lines: ['A screenshot of your explorable. A still image, not a video or a GIF.'] }
} as const;
