import list from './talk-about.txt?raw';

export const TALK_ABOUT_EXAMPLES = list
	.split('\n')
	.map((line) => line.trim())
	.filter(Boolean);
