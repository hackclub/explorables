export function getSlackHorizontalRuleFormat(Quill: any) {
	const BlockEmbed = Quill.import('blots/block/embed');
	class SlackHorizontalRule extends BlockEmbed {
		static blotName = 'slackhorizontalrule';
		static tagName = 'hr';
		static formats() {
			return { slackhorizontalrule: true };
		}
	}
	return SlackHorizontalRule;
}
