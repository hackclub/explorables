/** factory for Slack's `slackhorizontalrule` module, which mutes typing while a divider is selected */
export function getSlackHorizontalRuleModule(Quill: any): any {
	const Module = Quill.import('core/module');
	class SlackHorizontalRuleModule extends Module {
		constructor(quill: any, options: unknown) {
			super(quill, options);
			this.muteKeyEventsOnHrEmbed = this.muteKeyEventsOnHrEmbed.bind(this);
			this.listen();
		}

		listen(): void {
			this.quill.root.ownerDocument.addEventListener('keydown', this.muteKeyEventsOnHrEmbed);
		}

		unload(): void {
			this.quill.root.ownerDocument.removeEventListener('keydown', this.muteKeyEventsOnHrEmbed);
		}

		muteKeyEventsOnHrEmbed(event: KeyboardEvent): boolean {
			const range = this.quill.getSelection();
			if (range) {
				const format = this.quill.getFormat(range);
				if (format?.slackhorizontalrule) {
					if ([13, 37, 38, 39, 40].includes(event.keyCode)) return true;
					event.preventDefault();
				}
			}
			return true;
		}
	}
	return SlackHorizontalRuleModule;
}
