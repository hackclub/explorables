/** marks text that must not be auto-linked */
export function getSlackUnlinkedFormat(Quill: any) {
	const Inline = Quill.import('blots/inline');
	class SlackUnlinked extends Inline {
		static blotName = 'unlink';
		static tagName = ['ts-unlinked'];
		static formats(domNode: HTMLElement) {
			return domNode.tagName === 'TS-UNLINKED';
		}
	}
	return SlackUnlinked;
}
