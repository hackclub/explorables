export const FLAG_MAX = 40;
export const REVIEW_NOTE_MAX = 4000;
/** the flag filter value for projects with no flags, which no flag can spell */
export const UNFLAGGED = '(none)';

/** the review list's filters, carried in the query while reviewing */
export const FILTER_PARAMS = ['show', 'q', 'has', 'lacks', 'ids', 'sort'] as const;

export type Flag = {
	id: number;
	flag: string;
	note: string | null;
	byClaude: boolean;
	setBy: { username: string; slackId: string | null } | null;
	at: string;
};

export type HistoryEvent = { at: string; label: string; detail: string | null };

export const normalizeFlag = (raw: string) =>
	raw
		.toLowerCase()
		.replace(/[^a-z0-9 -]/g, '')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, FLAG_MAX);
