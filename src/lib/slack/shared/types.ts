export interface TextStyle {
	bold?: boolean;
	italic?: boolean;
	strike?: boolean;
	code?: boolean;
	underline?: boolean;
}

export interface RichTextText {
	type: 'text';
	text: string;
	style?: TextStyle;
}

export interface RichTextLink {
	type: 'link';
	url: string;
	text?: string;
	unsafe?: boolean;
	truncated?: boolean;
	style?: TextStyle;
}

export interface RichTextUser {
	type: 'user';
	user_id: string;
	style?: TextStyle;
}

export interface RichTextUsergroup {
	type: 'usergroup';
	usergroup_id: string;
	style?: TextStyle;
}

export interface RichTextChannel {
	type: 'channel';
	channel_id: string;
	style?: TextStyle;
}

export interface RichTextBroadcast {
	type: 'broadcast';
	range: 'here' | 'channel' | 'everyone';
	style?: TextStyle;
}

export interface RichTextEmoji {
	type: 'emoji';
	name: string;
	unicode?: string;
	skin_tone?: number;
	style?: TextStyle;
}

export interface RichTextDate {
	type: 'date';
	timestamp: number;
	format: string;
	url?: string;
	fallback?: string;
	style?: TextStyle;
}

export interface RichTextColor {
	type: 'color';
	value: string;
	style?: TextStyle;
}

export interface RichTextMessageMention {
	type: 'message_mention';
	message_ts: string;
	channel_id: string;
	author_id?: string;
	thread_ts?: string;
	url?: string;
	text?: string;
	style?: TextStyle;
}

export type RichTextInline =
	| RichTextText
	| RichTextLink
	| RichTextUser
	| RichTextUsergroup
	| RichTextChannel
	| RichTextBroadcast
	| RichTextEmoji
	| RichTextDate
	| RichTextColor
	| RichTextMessageMention;

export interface RichTextSection {
	type: 'rich_text_section';
	elements: RichTextInline[];
}

export interface RichTextList {
	type: 'rich_text_list';
	style: 'bullet' | 'ordered';
	indent?: number;
	offset?: number;
	border?: number;
	elements: RichTextSection[];
}

export interface RichTextPreformatted {
	type: 'rich_text_preformatted';
	elements: RichTextInline[];
	border?: number;
	language?: string;
}

export interface RichTextQuote {
	type: 'rich_text_quote';
	elements: RichTextInline[];
	border?: number;
}

/** inline heading inside a rich_text block (only accepted by Slack's client tokens) */
export interface RichTextHeader {
	type: 'rich_text_header';
	level?: number;
	elements: RichTextInline[];
}

export interface RichTextDivider {
	type: 'rich_text_divider';
}

export type RichTextElement =
	| RichTextSection
	| RichTextList
	| RichTextPreformatted
	| RichTextQuote
	| RichTextHeader
	| RichTextDivider;

export interface RichTextBlock {
	type: 'rich_text';
	block_id?: string;
	elements: RichTextElement[];
}

export interface HeaderBlock {
	type: 'header';
	block_id?: string;
	text: { type: 'plain_text'; text: string; emoji?: boolean };
	level?: number;
}

export interface DividerBlock {
	type: 'divider';
	block_id?: string;
}

export interface SectionBlock {
	type: 'section';
	block_id?: string;
	text?: { type: 'mrkdwn' | 'plain_text'; text: string; emoji?: boolean; verbatim?: boolean };
	fields?: { type: 'mrkdwn' | 'plain_text'; text: string }[];
}

export interface ContextBlock {
	type: 'context';
	block_id?: string;
	elements: (
		| { type: 'mrkdwn' | 'plain_text'; text: string }
		| { type: 'image'; image_url: string; alt_text: string }
	)[];
}

export interface UnknownBlock {
	type: string;
	block_id?: string;
	[key: string]: unknown;
}

export type Block = RichTextBlock | HeaderBlock | DividerBlock | SectionBlock | ContextBlock;

export interface BotIcons {
	emoji?: string;
	image_36?: string;
	image_48?: string;
	image_64?: string;
	image_72?: string;
}

export interface BotProfile {
	id?: string;
	name?: string;
	app_id?: string;
	user_id?: string;
	icons?: BotIcons;
	deleted?: boolean;
	team_id?: string;
}

/** the subset of a Slack message object the renderer reads */
export interface SlackMessage {
	ts: string;
	user?: string;
	bot_id?: string;
	app_id?: string;
	bot_profile?: BotProfile;
	username?: string;
	icons?: BotIcons;
	text?: string;
	blocks?: (Block | UnknownBlock)[];
	edited?: { user: string; ts: string };
	subtype?: string;
	thread_ts?: string;
	reply_count?: number;
	files?: unknown[];
	attachments?: unknown[];
}
