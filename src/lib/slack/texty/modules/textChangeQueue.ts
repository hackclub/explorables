import { isOpDelete, isOpRetain, isOpTextItem } from '../deltaOps';

/** what each module's `buildTextChangeDelta` receives besides the current contents */
export interface TextChangeContext {
	initialTextChangeDelta: any;
	oldContents: any;
	useWysiwyg?: boolean;
	formattingOnly: boolean;
	isSpaceInsertion: boolean;
	isDeletion: boolean;
	range: { index: number; length: number } | null;
}

export interface TextChangeModule {
	buildTextChangeDelta?(contents: any, context: TextChangeContext): any;
	afterTextChangeQueue?(contents: any): void;
}

export interface TextChangeQueueOptions {
	useWysiwyg?: boolean;
	getTextChangeModules(): TextChangeModule[];
	teamId?: string;
}

function isDeltaFormattingOnly(delta: any): boolean {
	return !!delta?.length() && delta.ops.every(isOpRetain);
}

function isDeltaDeletion(delta: any): boolean {
	if (!delta?.length()) return false;
	const ops = delta.ops;
	return (
		(ops.length === 1 && isOpDelete(ops[0])) ||
		(ops.length === 2 && isOpRetain(ops[0]) && !ops[0].attributes && isOpDelete(ops[1]))
	);
}

function isDeltaSpaceInsertion(delta: any): boolean {
	if (!delta?.length()) return false;
	const ops = delta.ops;
	const isSpace = (op: any) => isOpTextItem(op) && op.insert === ' ';
	const isPlainRetain = (op: any) => isOpRetain(op) && !op.attributes;
	return (
		(ops.length === 1 && isSpace(ops[0])) ||
		(ops.length === 2 && isPlainRetain(ops[0]) && isSpace(ops[1])) ||
		(ops.length === 3 && isPlainRetain(ops[0]) && isSpace(ops[1]) && isOpDelete(ops[2]))
	);
}

/** after each text change, runs every module's `buildTextChangeDelta` in order and applies the combined change once */
export function getTextChangeQueueModule(Quill: any) {
	const Module = Quill.import('core/module');
	const Delta = Quill.import('delta');
	class TextChangeQueueModule extends Module {
		declare quill: any;
		declare options: TextChangeQueueOptions;
		skipNextTextChange = false;
		isInsideComposition = false;
		compositionDelta: any = new Delta();

		constructor(quill: any, options: TextChangeQueueOptions) {
			super(quill, options);
			this.onTextChange = this.onTextChange.bind(this);
			this.startComposition = this.startComposition.bind(this);
			this.endComposition = this.endComposition.bind(this);
			quill.root.addEventListener('compositionstart', this.startComposition);
			quill.root.addEventListener('compositionend', this.endComposition);
			quill.on('text-change', this.onTextChange);
		}

		unload() {
			this.quill.root.removeEventListener('compositionstart', this.startComposition);
			this.quill.root.removeEventListener('compositionend', this.endComposition);
		}

		onTextChange(delta: any, oldContents: any) {
			if (this.skipNextTextChange) {
				this.skipNextTextChange = false;
				return;
			}
			if (this.isInsideComposition) this.compositionDelta = this.compositionDelta.compose(delta);
			this.processChanges(delta, oldContents);
		}

		startComposition() {
			this.isInsideComposition = true;
			this.compositionDelta = new Delta();
		}

		endComposition() {
			this.isInsideComposition = false;
			this.processChanges(this.compositionDelta);
		}

		isInComposition() {
			return this.isInsideComposition;
		}

		processChanges(delta: any, oldContents?: any) {
			const modules = this.options.getTextChangeModules();
			const contents = this.quill.getContents();
			if (!this.isInsideComposition) {
				let next = contents;
				const changedModules: TextChangeModule[] = [];
				const context: TextChangeContext = {
					initialTextChangeDelta: delta,
					oldContents,
					useWysiwyg: this.options.useWysiwyg,
					formattingOnly: isDeltaFormattingOnly(delta),
					isSpaceInsertion: isDeltaSpaceInsertion(delta),
					isDeletion: isDeltaDeletion(delta),
					range: this.quill.getSelection()
				};
				for (const module of modules) {
					if (!module?.buildTextChangeDelta) continue;
					const change = module.buildTextChangeDelta(next, context);
					if (change && change.length() > 0) {
						changedModules.push(module);
						next = next.compose(change);
					}
				}
				const diff = contents.diff(next);
				if (diff.length() > 0) {
					setTimeout(() => {
						const markdown = this.quill.getModule('slackmarkdown');
						const markdownChanged = !!markdown && changedModules.includes(markdown);
						if (this.quill.getContents().diff(contents).length() > 0 && !markdownChanged) return;
						// markdown conversions get their own undo step
						const delay = this.quill.history.options.delay;
						if (markdownChanged) this.quill.history.options.delay = 0;
						this.skipNextTextChange = true;
						this.quill.updateContents(diff, 'user');
						if (markdownChanged) this.quill.history.options.delay = delay;
						const after = this.quill.getContents();
						for (const module of modules) module?.afterTextChangeQueue?.(after);
					}, 0);
					return;
				}
			}
			for (const module of modules) module?.afterTextChangeQueue?.(contents);
		}
	}
	return TextChangeQueueModule;
}
