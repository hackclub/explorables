import { isOpRetain } from '../deltaOps';
import { stripFormattingFromDelta } from '../stripFormattingFromDelta';

/** turns emoji, mentions and links typed inside code into text, and strips inline formats from code blocks */
export function getCleanEmbedsInCodeModule(Quill: any) {
	const Module = Quill.import('core/module');
	class CleanEmbedsInCodeModule extends Module {
		buildTextChangeDelta(contents: any) {
			const change = stripFormattingFromDelta(contents, {
				removeEmbedsFromCode: true,
				stripAllInlineFormatting: false,
				stripInlineFormattingFromCodeBlock: true
			});
			if (!(change.ops.length === 1 && isOpRetain(change.ops[0])) || change.ops[0].attributes) return change;
		}
	}
	return CleanEmbedsInCodeModule;
}
