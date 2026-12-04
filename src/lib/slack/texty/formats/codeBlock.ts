/** one `div.ql-code-block` per line instead of quill's `pre` */
export function getCodeBlockFormat(Quill: any) {
	const Block = Quill.import('blots/block');
	const Text = Quill.import('blots/text');
	const Break = Quill.import('blots/break');
	const Cursor = Quill.import('blots/cursor');
	class CodeBlock extends Block {
		static blotName = 'code-block';
		static className = 'ql-code-block';
		static tagName = 'DIV';
		static allowedChildren: any[] = [Text, Break, Cursor];
		static TAB = '  ';
	}
	return { CodeBlock };
}
