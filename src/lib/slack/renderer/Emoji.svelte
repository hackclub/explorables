<script lang="ts">
	import {
		getStandardEmoji,
		getStandardEmojiByUnicode,
		parseEmojiName,
		SKIN_TONE_LABELS,
		standardEmojiUrl
	} from '../shared/emoji';
	import { getDirectory } from '../shared/directory.svelte';

	/** an emoji by `:name:` (with `::skin-tone-N`), unicode, or custom name; unknown names stay as text */
	let {
		name,
		unicode,
		skinTone,
		large = false
	}: { name: string; unicode?: string; skinTone?: number; large?: boolean } = $props();

	const directory = getDirectory();
	const parsed = $derived(parseEmojiName(name.replace(/^:|:$/g, '')));
	const tone = $derived(skinTone ?? parsed.skinTone);
	const standard = $derived(
		getStandardEmoji(parsed.name) ?? (unicode ? getStandardEmojiByUnicode(unicode)?.emoji : undefined)
	);
	const size = $derived(large ? 'large' : 'medium');
	const src = $derived(
		standard ? standardEmojiUrl(standard, tone, size, false) : directory.getCustomEmoji(parsed.name)
	);
	const srcset = $derived(standard && `${standardEmojiUrl(standard, tone, size, true)} 2x`);
	const colons = $derived(`:${parsed.name}:${tone ? `:skin-tone-${tone}:` : ''}`);
	const label = $derived(
		`${parsed.name.replace(/_|-/g, ' ')} emoji${tone && SKIN_TONE_LABELS[tone] ? ` with ${SKIN_TONE_LABELS[tone]} skin tone` : ''}`
	);
</script>

{#if !src}{colons}{:else if large}<img
		aria-label={label}
		alt={colons}
		data-stringify-type="emoji"
		data-stringify-emoji={colons}
		{src}
		{srcset}
		class="c-emoji c-emoji__large"
		data-qa="emoji"
	/>{:else}<span class="c-emoji c-emoji__medium c-emoji--inline" data-qa="emoji">
		<img aria-label={label} alt={colons} data-stringify-type="emoji" data-stringify-emoji={colons} {src} {srcset} />
	</span>{/if}
