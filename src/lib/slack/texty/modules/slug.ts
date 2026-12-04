import type { SlackSlugAttributes } from '../formats/slackSlug';

export interface SlackSlugOptions {
	/** slugs for pasted urls; urls left out stay plain links */
	resolveSlugs?: (urls: string[]) => Promise<Map<string, SlackSlugAttributes>>;
}

/** slack's getSlackSlugModule, cut to turning pasted urls into slugs once they resolve */
export function getSlackSlugModule(Quill: any) {
	const Module = Quill.import('core/module');
	const Delta = Quill.import('delta');
	return class SlackSlugModule extends Module {
		declare quill: any;
		declare options: SlackSlugOptions;
		processing = new Set<string>();

		constructor(quill: any, options: SlackSlugOptions) {
			super(quill, options);
			this.quill.on('text-change', (_delta: any, _old: any, source: string) => {
				if (source === 'user') this.unformatBrokenSlugs();
			});
		}

		unformatBrokenSlugs() {
			const change = new Delta();
			let index = 0;
			let lastIndex = 0;
			for (const op of this.quill.getContents().ops) {
				const length = typeof op.insert === 'string' ? op.insert.length : 1;
				const label: string | undefined = op.attributes?.slackslug?.label;
				if (typeof op.insert === 'string' && label !== undefined && op.insert !== label) {
					let keep = 0;
					while (label && op.insert.startsWith(label, keep) && keep + label.length <= length) keep += label.length;
					change.retain(index - lastIndex + keep).retain(length - keep, { slackslug: null });
					lastIndex = index + length;
				}
				index += length;
			}
			if (change.ops.length) this.quill.updateContents(change, 'api');
		}

		async processSlugs({ urls }: { urls: string[] }) {
			const pending = [...new Set(urls)].filter((url) => !this.processing.has(url)).slice(0, 10);
			if (!pending.length || !this.options.resolveSlugs) return;
			for (const url of pending) this.processing.add(url);
			const slugs = await this.options.resolveSlugs(pending).catch(() => new Map<string, SlackSlugAttributes>());
			for (const url of pending) this.processing.delete(url);
			if (!slugs.size) return;

			const change = new Delta();
			let index = 0;
			let lastIndex = 0;
			for (const op of this.quill.getContents().ops) {
				const length = typeof op.insert === 'string' ? op.insert.length : 1;
				const slug =
					typeof op.insert === 'string' && !op.attributes?.slackslug ? slugs.get(op.attributes?.link) : undefined;
				if (slug && op.insert === op.attributes.link) {
					const { link: _link, ...attributes } = op.attributes;
					change
						.retain(index - lastIndex)
						.delete(length)
						.insert(slug.label, { ...attributes, slackslug: slug });
					lastIndex = index + length;
				}
				index += length;
			}
			if (!change.ops.length) return;
			const selection = this.quill.getSelection();
			this.quill.history.cutoff();
			this.quill.updateContents(change, 'user');
			if (selection) this.quill.setSelection(change.transformPosition(selection.index), 0, 'silent');
		}
	};
}
