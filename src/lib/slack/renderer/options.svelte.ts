import { getContext, setContext } from 'svelte';

export interface RendererOptions {
	/** the viewer, whose mentions get slack's highlight */
	currentUserId?: string;
	time24?: boolean;
	/** where a user mention links (none without it) */
	userHref?: (id: string) => string;
	/** where a channel mention links (none without it) */
	channelHref?: (id: string) => string;
}

const KEY = Symbol('slack-renderer-options');

/** pass an object with getters so changes reach the components below */
export function setRendererOptions(options: RendererOptions) {
	setContext(KEY, options);
}

export function getRendererOptions(): RendererOptions {
	return getContext<RendererOptions | undefined>(KEY) ?? {};
}
