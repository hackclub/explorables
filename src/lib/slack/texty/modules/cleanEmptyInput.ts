import { doesAttributesContainBlockFormatting, isOpDelete, isOpInsert } from '../deltaOps';

/** drops a leftover block format (list, quote, code) after the whole input was deleted */
export function getCleanEmptyInputModule(Quill: any) {
	const Module = Quill.import('core/module');
	const Delta = Quill.import('delta');
	class CleanEmptyInputModule extends Module {
		buildTextChangeDelta(
			contents: any,
			{
				initialTextChangeDelta,
				useWysiwyg = false,
				formattingOnly = false
			}: { initialTextChangeDelta?: any; useWysiwyg?: boolean; formattingOnly?: boolean } = {}
		) {
			if (!useWysiwyg || formattingOnly) return;
			const ops = initialTextChangeDelta?.ops;
			if (!ops || ops.length !== 1) return;
			const op = ops[0];
			const only = contents?.ops?.length === 1 ? contents.ops[0] : null;
			const isOnlyBlockFormatting =
				!!only && isOpInsert(only) && only.insert === '\n' && doesAttributesContainBlockFormatting(only.attributes);
			if (isOpDelete(op) && !(op.delete <= 1) && isOnlyBlockFormatting) return new Delta().delete(1);
		}
	}
	return CleanEmptyInputModule;
}
