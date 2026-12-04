import { getCodeBlockFormat } from './formats/codeBlock';
import { getSlackBorderFormat } from './formats/slackBorder';
import { getSlackEmojiFormat } from './formats/slackEmoji';
import { getSlackHorizontalRuleFormat } from './formats/slackHorizontalRule';
import { getSlackMentionFormat } from './formats/slackMention';
import { getSlackSlugFormat } from './formats/slackSlug';
import { getSlackStrikeFormat } from './formats/slackStrike';
import { getSlackUnlinkedFormat } from './formats/slackUnlinked';
import { getCleanEmbedsInCodeModule } from './modules/cleanEmbedsInCode';
import { getCleanEmptyInputModule } from './modules/cleanEmptyInput';
import { getEmbedRulesModule } from './modules/embedRules';
import { getTextChangeQueueModule } from './modules/textChangeQueue';
import { getTextSanitizationModule } from './modules/textSanitization';

const initialized = new WeakSet<object>();

/** registers Texty's formats and core modules on `Quill`, plus `modules` keyed by module name (once per Quill) */
export function initTextyQuill(Quill: any, modules: Record<string, unknown> = {}): any {
	if (initialized.has(Quill)) return Quill;
	const moduleImports: Record<string, unknown> = {
		'modules/cleanembedsincode': getCleanEmbedsInCodeModule(Quill),
		'modules/cleanemptyinput': getCleanEmptyInputModule(Quill),
		'modules/textchangequeue': getTextChangeQueueModule(Quill),
		'modules/embedrules': getEmbedRulesModule(Quill),
		'modules/textsanitization': getTextSanitizationModule(Quill)
	};
	for (const [name, module] of Object.entries(modules)) moduleImports[`modules/${name}`] = module;
	Quill.register(
		{
			...moduleImports,
			'formats/slackmention': getSlackMentionFormat(Quill),
			'formats/slackslug': getSlackSlugFormat(Quill),
			'formats/slackemoji': getSlackEmojiFormat(Quill),
			'formats/unlink': getSlackUnlinkedFormat(Quill),
			'formats/slackhorizontalrule': getSlackHorizontalRuleFormat(Quill),
			'formats/strike': getSlackStrikeFormat(Quill),
			'formats/border': getSlackBorderFormat(Quill)
		},
		true
	);
	// inline formats allowed in code blocks; read before formats/code is overwritten below
	const { CodeBlock } = getCodeBlockFormat(Quill);
	for (const name of [
		'blots/inline',
		'formats/bold',
		'formats/italic',
		'formats/underline',
		'formats/strike',
		'formats/code',
		'formats/link',
		'formats/unlink',
		'formats/slackemoji',
		'formats/slackmention',
		'formats/slackslug'
	]) {
		CodeBlock.allowedChildren.push(Quill.import(name));
	}
	// slack registers its code block under formats/code, so parchment's "code-block" becomes it while inline "code" stays stock
	Quill.register({ 'formats/code': CodeBlock }, true);
	initialized.add(Quill);
	return Quill;
}
