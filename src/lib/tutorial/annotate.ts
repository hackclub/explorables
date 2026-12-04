/** a clickable explanation: `marks` are bits of the code it underlines, each matched at its first unclaimed spot */
export type Note = { label: string; closing?: string; text: string; marks: string[] };
export type Segment = { text: string; note?: number };

export function annotate(code: string, notes: Note[]): Segment[] {
	const claimed: { start: number; end: number; note: number }[] = [];
	const overlaps = (start: number, end: number) => claimed.some((c) => start < c.end && c.start < end);

	notes.forEach((note, i) => {
		for (const mark of note.marks) {
			let start = code.indexOf(mark);
			while (start !== -1 && overlaps(start, start + mark.length)) start = code.indexOf(mark, start + 1);
			if (start === -1) throw new Error(`annotate: no unclaimed "${mark}" for "${note.label}"`);
			claimed.push({ start, end: start + mark.length, note: i });
		}
	});
	claimed.sort((a, b) => a.start - b.start);

	const segments: Segment[] = [];
	let at = 0;
	for (const { start, end, note } of claimed) {
		if (start > at) segments.push({ text: code.slice(at, start) });
		segments.push({ text: code.slice(start, end), note });
		at = end;
	}
	if (at < code.length) segments.push({ text: code.slice(at) });
	return segments;
}
