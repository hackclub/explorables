import type { SlackDirectory } from '../shared/directory';
import type { BotIcons, SlackMessage } from '../shared/types';

// slack collapses a sender's messages sent within this many seconds of the previous one
const ADJACENT_SECONDS = 300;

const sameIcons = (a?: BotIcons, b?: BotIcons) =>
	a?.emoji === b?.emoji &&
	a?.image_36 === b?.image_36 &&
	a?.image_48 === b?.image_48 &&
	a?.image_64 === b?.image_64 &&
	a?.image_72 === b?.image_72;

const sameDay = (a: string, b: string) =>
	new Date(Number(a) * 1000).toDateString() === new Date(Number(b) * 1000).toDateString();

/** slack's isAdjacentMessage: whether `message` draws as a continuation of `prev` */
export function isAdjacentMessage(prev: SlackMessage | undefined, message: SlackMessage): boolean {
	if (!prev) return false;
	if (prev.reply_count || message.reply_count || message.subtype === 'thread_broadcast') return false;
	if (prev.user && message.user && prev.user !== message.user) return false;
	if (Number(message.ts) - Number(prev.ts) > ADJACENT_SECONDS || !sameDay(prev.ts, message.ts)) return false;
	if (message.user) return message.user === prev.user;
	if (message.bot_id)
		return (
			message.bot_id === prev.bot_id &&
			(!message.username || message.username === prev.username) &&
			sameIcons(message.icons, prev.icons)
		);
	return !!message.username && message.username === prev.username;
}

/** a post made with a person's user token: slack draws it as that person, with no app name or badge */
export function isUserTokenPost(message: SlackMessage): boolean {
	return (
		!!message.user &&
		!!message.bot_profile &&
		!message.bot_profile.user_id &&
		message.subtype !== 'bot_message' &&
		!message.username
	);
}

/** the name slack draws for a message's sender, undefined while the user is unknown */
export function senderName(message: SlackMessage, directory: SlackDirectory): string | undefined {
	if (message.bot_id && !isUserTokenPost(message) && (message.username || message.bot_profile?.name))
		return message.username ?? message.bot_profile?.name;
	return message.user ? directory.getUser(message.user)?.name : message.username;
}
