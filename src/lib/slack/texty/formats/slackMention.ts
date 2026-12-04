export interface SlackMentionValue {
	id: string;
	label: string;
	mention?: boolean;
	unverified?: boolean;
	tabId?: string;
	privateAgentMention?: boolean;
}

const isMac = typeof navigator !== 'undefined' && /Macintosh/i.test(navigator.userAgent);

export function getSlackMentionFormat(Quill: any) {
	const Inline = Quill.import('blots/inline');
	class SlackMention extends Inline {
		static blotName = 'slackmention';
		static tagName = 'ts-mention';
		static create(value: SlackMentionValue) {
			const node: HTMLElement = super.create(value);
			node.setAttribute('data-id', value.id);
			node.setAttribute('data-label', value.label);
			node.setAttribute('spellcheck', 'false');
			if (value.tabId) node.setAttribute('data-tab-id', value.tabId);
			if (value.unverified) {
				node.setAttribute('data-title', `Several matches for ${value.label}`);
				node.setAttribute('role', isMac ? 'link' : 'mark');
				node.setAttribute('aria-roledescription', 'Unknown user mention');
			}
			if (value.privateAgentMention) node.setAttribute('data-private-agent-mention', 'true');
			const classes = ['c-member_slug', 'c-member_slug--link', 'ts_tip_texty'];
			if (value.mention) classes.push('c-member_slug--mention');
			if (value.unverified) classes.push('c-member_slug--unverified');
			node.setAttribute('class', classes.join(' '));
			node.setAttribute('dir', 'ltr');
			return node;
		}
		static formats(domNode: HTMLElement): SlackMentionValue {
			const tabId = domNode.getAttribute('data-tab-id');
			return {
				id: domNode.getAttribute('data-id') ?? '',
				label: domNode.getAttribute('data-label') ?? '',
				mention: domNode.classList.contains('c-member_slug--mention'),
				unverified: domNode.classList.contains('c-member_slug--unverified'),
				...(tabId && { tabId }),
				...(domNode.getAttribute('data-private-agent-mention') === 'true' && { privateAgentMention: true })
			};
		}
	}
	return SlackMention;
}
