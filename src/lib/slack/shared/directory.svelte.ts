import { getContext, setContext } from 'svelte';
import { createSubscriber } from 'svelte/reactivity';
import { emptyDirectory, type SlackDirectory } from './directory';

const KEY = Symbol('slack-directory');

/** makes `directory` available to every Slack component below the caller */
export function setDirectory(directory: SlackDirectory) {
	setContext(KEY, directory);
}

/** the directory as provided, for code that must not re-run when new data arrives */
export function getRawDirectory(): SlackDirectory {
	return getContext<SlackDirectory | undefined>(KEY) ?? emptyDirectory;
}

/** the current directory, whose lookups re-run the reading effect or template when it reports new data */
export function getDirectory(): SlackDirectory {
	const directory = getRawDirectory();
	const track = createSubscriber((update) => directory.subscribe?.(update));
	return {
		getUser: (id) => (track(), directory.getUser(id)),
		getChannel: (id) => (track(), directory.getChannel(id)),
		getUsergroup: directory.getUsergroup && ((id) => (track(), directory.getUsergroup?.(id))),
		getCustomEmoji: (name) => (track(), directory.getCustomEmoji(name)),
		searchUsers: directory.searchUsers?.bind(directory),
		searchChannels: directory.searchChannels?.bind(directory),
		searchUsergroups: directory.searchUsergroups?.bind(directory),
		searchCustomEmoji: directory.searchCustomEmoji?.bind(directory),
		subscribe: directory.subscribe?.bind(directory)
	};
}
