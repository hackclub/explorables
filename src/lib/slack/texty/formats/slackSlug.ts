export interface SlackSlugAttributes {
	id: string;
	label: string;
	url?: string;
	type?: 'message' | 'link';
	authorId?: string;
	/** channel id for message slugs */
	secondaryObjectId?: string;
	/** thread ts for message slugs */
	tertiaryObjectId?: string;
}

const MESSAGE_ICON =
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path fill="currentColor" d="M17 10a7 7 0 1 0-3.605 6.124l.128-.057a.8.8 0 0 1 .274-.037l.138.02 2.795.68-.68-2.795-.02-.138a.75.75 0 0 1 .094-.402A7 7 0 0 0 17 10m1.5 0a8.5 8.5 0 0 1-.925 3.857l.904 3.715a.75.75 0 0 1-.907.907l-3.715-.904A8.5 8.5 0 1 1 18.5 10"/></svg>';
const LINK_ICON =
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M17.255 2.695a4.25 4.25 0 0 0-6.01 0L9.47 4.47a.75.75 0 1 0 1.06 1.06l1.776-1.775a2.75 2.75 0 0 1 3.888 0l.051.051a2.75 2.75 0 0 1 0 3.889l-3.18 3.18a2.75 2.75 0 0 1-3.979-.095l-.031-.034a.75.75 0 0 0-1.11 1.01l.03.033a4.25 4.25 0 0 0 6.151.146l3.18-3.18a4.25 4.25 0 0 0 0-6.01zM2.745 17.306a4.25 4.25 0 0 0 6.01 0l1.775-1.775a.75.75 0 1 0-1.06-1.06l-1.776 1.775a2.75 2.75 0 0 1-3.888 0l-.051-.051a2.75 2.75 0 0 1 0-3.889l3.18-3.18a2.75 2.75 0 0 1 3.98.095l.03.034a.75.75 0 0 0 1.11-1.01l-.03-.033a4.25 4.25 0 0 0-6.15-.146l-3.18 3.18a4.25 4.25 0 0 0 0 6.01z"/></svg>';

/** slack's getSlackSlugFormat: an inline blot whose text is the label */
export function getSlackSlugFormat(Quill: any) {
	const Inline = Quill.import('blots/inline');
	class SlackSlug extends Inline {
		static blotName = 'slackslug';
		static tagName = 'ts-slug';
		static create(value: SlackSlugAttributes) {
			const node: HTMLElement = super.create(value);
			node.setAttribute('data-id', value.id);
			node.setAttribute('data-label', value.label);
			if (value.url) node.setAttribute('data-url', value.url);
			if (value.type) node.setAttribute('data-type', value.type);
			if (value.authorId) node.setAttribute('data-author-id', value.authorId);
			if (value.secondaryObjectId) node.setAttribute('data-secondary-object-id', value.secondaryObjectId);
			if (value.tertiaryObjectId) node.setAttribute('data-tertiary-object-id', value.tertiaryObjectId);
			node.setAttribute('class', value.type ? 'c-slackslug c-slackslug--resolved' : 'c-slackslug c-slackslug--pending');
			node.setAttribute('dir', 'ltr');
			node.setAttribute('spellcheck', 'false');
			node.setAttribute('role', 'link');
			node.setAttribute('aria-roledescription', value.type === 'message' ? 'Message link' : 'Link');
			const icon = value.type === 'message' ? MESSAGE_ICON : LINK_ICON;
			node.setAttribute('style', `--editor-local-icon: url(data:image/svg+xml,${encodeURIComponent(icon)})`);
			return node;
		}
		static formats(node: HTMLElement): SlackSlugAttributes {
			const attr = (name: string) => node.getAttribute(name) || undefined;
			return {
				id: attr('data-id') ?? '',
				label: attr('data-label') ?? '',
				url: attr('data-url'),
				type: attr('data-type') as SlackSlugAttributes['type'],
				authorId: attr('data-author-id'),
				secondaryObjectId: attr('data-secondary-object-id'),
				tertiaryObjectId: attr('data-tertiary-object-id')
			};
		}
	}
	return SlackSlug;
}
