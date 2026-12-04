export interface SlackUser {
	id: string;
	/** display name, falling back to real name */
	name: string;
	realName?: string;
	avatarUrl?: string;
	isBot?: boolean;
}

export interface SlackChannel {
	id: string;
	name: string;
	isPrivate?: boolean;
	isIm?: boolean;
	isMpim?: boolean;
}

export interface SlackUsergroup {
	id: string;
	handle: string;
	name?: string;
}

/** one entry of chat.slugifyUrl's `slugs` (fields used here) */
export interface SlugifyResult {
	slug_type: string;
	display_url?: string;
	ts?: string;
	channel_id?: string;
	thread_ts?: string;
	author_id?: string;
}

export interface CustomEmoji {
	name: string;
	/** image url, with aliases already resolved */
	url: string;
}

/** where the components look up workspace data: getters are synchronous (undefined until loaded) and `subscribe` listeners fire when data arrives */
export interface SlackDirectory {
	getUser(id: string): SlackUser | undefined;
	getChannel(id: string): SlackChannel | undefined;
	getUsergroup?(id: string): SlackUsergroup | undefined;
	/** url of a custom emoji, undefined for unknown names */
	getCustomEmoji(name: string): string | undefined;
	searchUsers?(query: string): Promise<SlackUser[]>;
	searchChannels?(query: string): Promise<SlackChannel[]>;
	searchUsergroups?(query: string): Promise<SlackUsergroup[]>;
	searchCustomEmoji?(query: string): Promise<CustomEmoji[]>;
	/** chat.slugifyUrl's `slugs` for pasted urls (at most 10); slack only answers it for browser session tokens, so call it from a server */
	slugifyUrls?(urls: string[]): Promise<Record<string, SlugifyResult>>;
	/** a message's author, for pasted message links when there's no slugifyUrls */
	getMessage?(channelId: string, ts: string, threadTs?: string): Promise<{ user?: string } | undefined>;
	subscribe?(listener: () => void): () => void;
}

export const emptyDirectory: SlackDirectory = {
	getUser: () => undefined,
	getChannel: () => undefined,
	getCustomEmoji: () => undefined
};
