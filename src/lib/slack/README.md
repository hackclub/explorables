# Slack composer and message renderer

Svelte 5 port of Slack's web message composer (Quill-based "Texty") and message renderer. Browser only: `SlackComposer` loads Quill, so render it from a page with `export const ssr = false` or inside `{#if browser}`.

```svelte
<script lang="ts">
	import { SlackComposer, SlackDirectoryProvider, SlackMessageList } from '#lib/slack';
	import '#lib/slack/styles/tokens.css';
	import '#lib/slack/styles/renderer.css';
	import '#lib/slack/styles/composer.css';
	import '#lib/slack/styles/autocomplete.css';
	import '#lib/slack/styles/emoji-picker.css';
</script>

<SlackDirectoryProvider {directory}>
	<SlackMessageList {messages} currentUserId={me} />
	<SlackComposer placeholder="Message #general" onsubmit={({ text, blocks }) => post(text, blocks)} />
</SlackDirectoryProvider>
```

`directory` is a `SlackDirectory` (`shared/directory.ts`): synchronous user, channel, usergroup and custom emoji lookups, async search for autocomplete, and `subscribe` so views refresh when data arrives. Wrap the page in `.sk-client-theme--dark` and pass `theme="dark"` for dark mode.

`vendor/quill.js` is Slack's Quill fork, kept as is apart from a `@ts-nocheck` line. `texty/` and the renderer's `mrkdwn.ts`, `dates.ts`, `richText.ts` and `grouping.ts` have no Svelte in them.

Slack's CSS assumes a clean page, so site-wide element rules (for example `.plain button`) can restyle its buttons.
