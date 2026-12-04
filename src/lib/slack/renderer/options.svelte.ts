import { getContext, setContext } from 'svelte';

export interface RendererOptions {
	/** the viewer, whose mentions get slack's highlight */
	currentUserId?: string;
	time24?: boolean;
}

const KEY = Symbol('slack-renderer-options');

/** pass an object with getters so changes reach the components below */
export function setRendererOptions(options: RendererOptions) {
	setContext(KEY, options);
}

export function getRendererOptions(): RendererOptions {
	return getContext<RendererOptions | undefined>(KEY) ?? {};
}
