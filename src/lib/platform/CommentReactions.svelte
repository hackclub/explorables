<script lang="ts">
	import Avatar from '#lib/platform/Avatar.svelte';
	import type { Reaction } from '#lib/server/db/schema.ts';
	import { getStandardEmoji, parseEmojiName, standardEmojiUrl } from '#lib/slack/shared/emoji.ts';

	let {
		reactions,
		names,
		emoji,
		me,
		canReact,
		head = false,
		onToggle
	}: {
		reactions: Reaction[];
		names: Record<string, string>;
		emoji: Record<string, string>;
		me: string | null;
		canReact: boolean;
		/** the React button among a comment's actions, instead of the reactions */
		head?: boolean;
		onToggle: (name: string, on: boolean) => void;
	} = $props();

	let Picker: typeof import('#lib/slack/composer/EmojiPicker.svelte').default | null = $state(null);
	let picking = $state(false);
	const SHOWN = 4;

	function image(name: string) {
		const { name: base, skinTone } = parseEmojiName(name);
		const standard = getStandardEmoji(base);
		return standard ? standardEmojiUrl(standard, skinTone, 'small', true) : emoji[base];
	}

	// as Slack says it, with the first few names
	function who(reaction: Reaction) {
		const people = reaction.users.map((id) => (id === me ? 'You' : (names[id] ?? 'Someone')));
		const more = reaction.count - people.length;
		const list = more > 0 ? [...people, `${more} more`] : people;
		const joined = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0];
		return `${joined} reacted with :${reaction.name}:`;
	}

	async function openPicker() {
		if (picking) return (picking = false);
		Picker ??= (await import('#lib/slack/composer/EmojiPicker.svelte')).default;
		picking = true;
	}

	function pick(name: string) {
		picking = false;
		if (!reactions.some((r) => r.name === name && me && r.users.includes(me))) onToggle(name, true);
	}
</script>

{#if head}
	{#if canReact}
		<span class="comment-reaction-picker platform-slack-ui">
			<button
				type="button"
				class="comment-action"
				data-qa="emoji_toolbar_button"
				aria-expanded={picking}
				onclick={openPicker}
			>
				React
			</button>
			{#if picking && Picker}<Picker onPick={pick} onClose={() => (picking = false)} />{/if}
		</span>
	{/if}
{:else if reactions.length}
	<div class="c-reaction_bar comment-reactions" role="group" aria-label="Reactions">
		{#each reactions as reaction (reaction.name)}
			{@const reacted = Boolean(me && reaction.users.includes(me))}
			{@const src = image(reaction.name)}
			<button
				type="button"
				class={['c-button-unstyled', 'c-reaction', { 'c-reaction--reacted': reacted }]}
				aria-pressed={reacted}
				title={who(reaction)}
				disabled={!canReact}
				onclick={() => onToggle(reaction.name, !reacted)}
			>
				<span class="c-reaction__face">
					{#if src}
						<img class="c-emoji c-emoji__small" {src} alt=":{reaction.name}:" />
					{:else}
						:{reaction.name}:
					{/if}

					<span class="c-reaction__count">{reaction.count}</span>
					<span class="comment-reactors">
						{#each reaction.users.slice(0, SHOWN) as id (id)}
							<Avatar username={names[id] ?? '?'} slackId={id} size="1.25rem" />
						{/each}
						{#if reaction.count > SHOWN}<span class="comment-reactors-more">+{reaction.count - SHOWN}</span>{/if}
					</span>
				</span>
			</button>
		{/each}
	</div>
{/if}
