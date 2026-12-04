/** slack's strike: a bold subclass so `<strike>` from pastes also maps to it */
export function getSlackStrikeFormat(Quill: any) {
	const Bold = Quill.import('formats/bold');
	class Strike extends Bold {
		static blotName = 'strike';
		static tagName = ['S', 'STRIKE'];
	}
	return Strike;
}
