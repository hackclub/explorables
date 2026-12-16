<script lang="ts">
	import { reportError } from '#lib/report-error.ts';
	import '#lib/slack/styles/tokens.css';
	import '#lib/slack/styles/renderer.css';
	import '#lib/slack/styles/composer.css';
	import '#lib/slack/styles/autocomplete.css';
	import '#lib/slack/styles/emoji-picker.css';
	import '#lib/platform/slack-ui.css';
	import { onMount } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import SlackComposer, { loadComposer } from '#lib/slack/composer/SlackComposer.svelte';
	import type { SlackDirectory } from '#lib/slack/shared/directory.ts';
	import SlackDirectoryProvider from '#lib/slack/shared/SlackDirectoryProvider.svelte';
	import type { Block } from '#lib/slack/shared/types.ts';

	let {
		id,
		value,
		blocks,
		known,
		maxlength,
		describedby,
		invalid
	}: {
		id: string;
		value: string;
		blocks: unknown[] | null;
		/** names, channels and custom emoji the bio already mentions */
		known: { names: Record<string, string>; channels: Record<string, string>; emoji: Record<string, string> };
		maxlength: number;
		describedby?: string;
		invalid: boolean;
	} = $props();

	let composer: SlackComposer | undefined = $state();
	let ready = $state(false);
	let field: HTMLElement | undefined = $state();

	// the plain textarea until the composer loads, so it works without javascript
	onMount(() => {
		// loads when the editor opens, like the comment box
		const details = field?.closest('details');
		const load = () =>
			loadComposer().then(
				() => (ready = true),
				// the textarea still works, but someone should know the editor didn't load
				(error) => reportError('bio editor', error)
			);
		if (!details || details.open) load();
		else details.addEventListener('toggle', load, { once: true });
		const form = field?.closest('form');
		if (!form) return;
		const fill = (event: FormDataEvent) => {
			if (!ready || !composer) return;
			const { text, blocks } = composer.current();
			event.formData.set('bio', text);
			event.formData.set('bio_blocks', JSON.stringify(blocks));
		};
		form.addEventListener('formdata', fill);
		return () => form.removeEventListener('formdata', fill);
	});

	const found = new SvelteMap<string, string>();
	const foundChannels = new SvelteMap<string, string>();
	const foundEmoji = new SvelteMap<string, string>();
	const search = async <T,>(query: string) => {
		const response = await fetch(`/slack/directory?${query}`);
		return (response.ok ? await response.json() : []) as T;
	};
	const directory: SlackDirectory = {
		getUser: (userId) => {
			const name = known.names[userId] ?? found.get(userId);
			return name ? { id: userId, name } : undefined;
		},
		getChannel: (channelId) => {
			const name = known.channels[channelId] ?? foundChannels.get(channelId);
			return name ? { id: channelId, name } : undefined;
		},
		getCustomEmoji: (name) => known.emoji[name] ?? foundEmoji.get(name),
		searchUsers: async (query) => {
			const people = await search<{ id: string; name: string }[]>(`q=${encodeURIComponent(query)}`);
			for (const person of people) found.set(person.id, person.name);
			return people.map((person) => ({ ...person, avatarUrl: `/avatars/${person.id}` }));
		},
		searchChannels: async (query) => {
			const channels = await search<{ id: string; name: string }[]>(`channels&q=${encodeURIComponent(query)}`);
			for (const channel of channels) foundChannels.set(channel.id, channel.name);
			return channels;
		},
		searchCustomEmoji: async (query) => {
			const emoji = await search<{ name: string; url: string }[]>(`emoji&q=${encodeURIComponent(query)}`);
			for (const { name, url } of emoji) foundEmoji.set(name, url);
			return emoji;
		},
		slugifyUrls: (urls) => search(new URLSearchParams(urls.map((url) => ['slugs', url])).toString())
	};
	const initial = $derived(
		(blocks?.length
			? blocks
			: [
					{ type: 'rich_text', elements: [{ type: 'rich_text_section', elements: [{ type: 'text', text: value }] }] }
				]) as Block[]
	);
</script>

<div class="bio-field" bind:this={field}>
	{#if ready}
		<SlackDirectoryProvider {directory}>
			<SlackComposer
				bind:this={composer}
				class="bio-composer platform-slack-ui"
				initialBlocks={value ? initial : undefined}
				broadcastKeywords={false}
				enterAddsLine
				ariaLabel="Bio"
				minLines={3}
				onsubmit={() => {
					field?.closest('form')?.requestSubmit();
					return false;
				}}
				sendButton={noSend}
			/>
		</SlackDirectoryProvider>
	{:else}
		<textarea {id} name="bio" {value} {maxlength} aria-invalid={invalid || undefined} aria-describedby={describedby}
		></textarea>
	{/if}
</div>

{#snippet noSend()}{/snippet}

<style>
	/* the about box sets white text, which the composer would inherit */
	.bio-field {
		color: var(--ink);
	}
	.bio-field :global(.bio-composer) {
		--font-family-default: var(--font-body);
	}
</style>
