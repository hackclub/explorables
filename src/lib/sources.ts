// readable names for the raw refs, utm values and referrer sites behind each source; anything missing gets tidied up
const NAMES: Record<string, string> = {
	// Hack Club
	slack_announcement: 'Slack announcement',
	announcements_email: 'Announcements email',
	programs: 'Hack Club programs page',
	'hack-club-explore': 'hack.club/explore link',
	slack: 'Slack link without a tag',
	'slack community': 'Already in the Slack, no link',
	'hackclub.com': 'hackclub.com',
	email: 'Email',
	// CodeAI
	hourofai: 'Hour of AI site',
	'hourofai.org': 'Hour of AI site',
	codeai: 'code.org',
	'code.org': 'code.org',
	landing_page: 'Explorables page',
	home_page: 'Homepage',
	home_page_special_banner: 'Homepage banner',
	hero_get_notified: 'Top "Get notified" button',
	footer_get_notified: 'Bottom "Get notified" button',
	step1_sign_up: 'Step 1 "Sign up" button',
	step1_stickers: 'Step 1 "Stickers" button',
	educator_guide: 'Educator guide link',
	educator_workshop: 'Educator workshop link',
	// elsewhere
	'chatgpt.com': 'ChatGPT',
	'gemini.google.com': 'Gemini',
	'perplexity.ai': 'Perplexity',
	'claude.ai': 'Claude',
	'copilot.microsoft.com': 'Copilot',
	google: 'Google',
	bing: 'Bing',
	duckduckgo: 'DuckDuckGo',
	instagram: 'Instagram',
	youtube: 'YouTube',
	x: 'X',
	reddit: 'Reddit',
	discord: 'Discord'
};

/** a raw source, medium or button as people read it; nothing known reads Unknown */
export function sourceName(raw: string | null) {
	if (!raw) return 'Unknown';
	const known = NAMES[raw.toLowerCase()];
	if (known) return known;
	if (/\.[a-z]{2,}$/i.test(raw)) return raw.toLowerCase();
	const words = raw.replace(/[_-]+/g, ' ').trim();
	return words.charAt(0).toUpperCase() + words.slice(1);
}

/** who gets credit, then the page or campaign that sent them, then the button on it; the last two only when known */
export function sourcePath(group: string, detail: string | null, placement: string | null) {
	if (!detail) return [group];
	return placement ? [group, sourceName(detail), sourceName(placement)] : [group, sourceName(detail)];
}
export const sourceText = (path: string[]) => path.join(' / ');

export type SourceCounts = { people: number; welcomed: number; newcomers: number };
export type SourceRow = SourceCounts & {
	group: string;
	detail: string | null;
	placement: string | null;
	ref: string | null;
	utmSource: string | null;
	medium: string | null;
	campaign: string | null;
	content: string | null;
	referrer: string | null;
	overridden: boolean;
};
/** raw rows are what was stored, as it was stored */
export type SourceNode = SourceCounts & { key: string; label: string; raw?: boolean; children: SourceNode[] };

/** exactly what we stored about how someone arrived, before any rules */
export function rawLabel(row: Omit<SourceRow, keyof SourceCounts | 'group' | 'detail' | 'placement'>) {
	const parts = [
		row.ref && `ref=${row.ref}`,
		row.utmSource && `utm_source=${row.utmSource}`,
		row.medium && `utm_medium=${row.medium}`,
		row.campaign && `utm_campaign=${row.campaign}`,
		row.content && `utm_content=${row.content}`,
		row.referrer && `referrer ${row.referrer}`
	].filter(Boolean);
	const stored = parts.length ? parts.join(' ') : 'no ref, utm tags or referrer';
	return row.overridden ? `set by an admin; came with ${stored}` : stored;
}

// most people first, but what we can't place always last
const byPeople = (a: SourceNode, b: SourceNode) =>
	Number(a.label === 'Unknown') - Number(b.label === 'Unknown') ||
	b.people - a.people ||
	a.label.localeCompare(b.label);

function add(into: SourceCounts, row: SourceCounts) {
	into.people += row.people;
	into.welcomed += row.welcomed;
	into.newcomers += row.newcomers;
}

/** who gets credit, then each campaign, then each button, with what was stored under each last row */
export function sourceTree(rows: SourceRow[]): SourceNode[] {
	const root: SourceNode = { key: '', label: '', people: 0, welcomed: 0, newcomers: 0, children: [] };
	const raws = new Map<SourceNode, Map<string, SourceCounts>>();
	const child = (parent: SourceNode, key: string, label: string) => {
		const found = parent.children.find((c) => c.key === key);
		if (found) return found;
		const made: SourceNode = { key, label, people: 0, welcomed: 0, newcomers: 0, children: [] };
		parent.children.push(made);
		return made;
	};
	for (const row of rows) {
		const [group, campaign, placement] = sourcePath(row.group, row.detail, row.placement);
		const path = [child(root, group, group)];
		if (campaign) path.push(child(path[0], `${group}/${row.detail}`, campaign));
		// people with no button sit under their campaign as Unknown, so a campaign's rows add up
		if (campaign) path.push(child(path[1], `${group}/${row.detail}/${row.placement}`, placement ?? 'Unknown'));
		for (const node of path) {
			add(node, row);
			const mine = raws.get(node) ?? new Map<string, SourceCounts>();
			raws.set(node, mine);
			const label = rawLabel(row);
			const counts = mine.get(label) ?? { people: 0, welcomed: 0, newcomers: 0 };
			add(counts, row);
			mine.set(label, counts);
		}
	}
	const tidy = (nodes: SourceNode[]) => {
		for (const node of nodes) {
			if (node.children.length === 1 && node.children[0].label === 'Unknown') node.children = [];
			if (node.children.length) tidy(node.children);
			else
				node.children = [...(raws.get(node) ?? [])]
					.map(([label, counts]) => ({ key: `${node.key}//${label}`, label, raw: true, ...counts, children: [] }))
					.sort((a, b) => b.people - a.people || a.label.localeCompare(b.label));
			node.children.sort((a, b) => (a.raw || b.raw ? 0 : byPeople(a, b)));
		}
	};
	tidy(root.children);
	return root.children.sort(byPeople);
}
