# Slack composer and message renderer

Svelte 5 port of Slack's web message composer (Quill-based "Texty") and message renderer. Import modules directly; there's no index. The composer loads Quill lazily in the browser and shows a plain-text stand-in until then.

```svelte
<script lang="ts">
	import '#lib/slack/styles/tokens.css';
	import '#lib/slack/styles/renderer.css';
	import '#lib/slack/styles/composer.css';
	import '#lib/slack/styles/autocomplete.css';
	import '#lib/slack/styles/emoji-picker.css';
	import SlackComposer from '#lib/slack/composer/SlackComposer.svelte';
	import Blocks from '#lib/slack/renderer/Blocks.svelte';
	import SlackDirectoryProvider from '#lib/slack/shared/SlackDirectoryProvider.svelte';
</script>

<SlackDirectoryProvider {directory}>
	<Blocks blocks={message.blocks} />
	<SlackComposer placeholder="Message #general" onsubmit={({ text, blocks }) => post(text, blocks)} />
</SlackDirectoryProvider>
```

`directory` is a `SlackDirectory` (`shared/directory.ts`): synchronous user, channel, usergroup and custom emoji lookups, async search for autocomplete, and `subscribe` so views refresh when data arrives. `renderer/Mrkdwn.svelte` draws a message's `text` when it has no blocks.

`vendor/quill.js` is Slack's Quill fork (1.3.7-slack8), wrapped as an ES module. `texty/` and the renderer's `mrkdwn.ts`, `dates.ts` and `richText.ts` have no Svelte in them.

Slack's CSS assumes a clean page, so site-wide element rules (for example `.plain button`) can restyle its buttons.
