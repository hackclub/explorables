<script lang="ts">
	import { onMount } from 'svelte';
	import type { CustomEmoji } from '../shared/directory';
	import { getDirectory } from '../shared/directory.svelte';
	import {
		getStandardEmoji,
		searchStandardEmoji,
		type StandardEmoji,
		standardEmojiList,
		standardEmojiUrl
	} from '../shared/emoji';
	import { EMOJI_PICKER_TABS } from './emojiPickerTabs';

	const ROW_SIZE = 9;
	const DEFAULT_FREQUENT = ['+1', 'white_check_mark', 'eyes', 'raised_hands', 'heart', 'joy', 'tada', 'fire', 'pray'];
	const FREQUENT_KEY = 'slack-rebuilt-components:frequent-emoji';

	interface PickerEmoji {
		name: string;
		aliases: string[];
		url: string;
		largeUrl: string;
	}
	interface Section {
		label: string;
		emoji: PickerEmoji[];
	}

	/** emoji picker without gifs, skin tones or adding emoji */
	let { onPick, onClose }: { onPick: (name: string) => void; onClose: () => void } = $props();

	const directory = getDirectory();
	let query = $state('');
	let custom = $state.raw<CustomEmoji[]>([]);
	let hovered = $state.raw<PickerEmoji | null>(null);
	let current = $state(EMOJI_PICKER_TABS[0].label);
	let root = $state<HTMLDivElement>();
	let scroller = $state<HTMLDivElement>();
	const q = $derived(query.trim().toLowerCase().replace(/^:|:$/g, ''));

	function fromStandard(emoji: StandardEmoji): PickerEmoji {
		return {
			name: emoji.name,
			aliases: emoji.names,
			url: standardEmojiUrl(emoji),
			largeUrl: standardEmojiUrl(emoji, undefined, 'large')
		};
	}

	function fromCustom(emoji: CustomEmoji): PickerEmoji {
		return { name: emoji.name, aliases: [emoji.name], url: emoji.url, largeUrl: emoji.url };
	}

	function readFrequent(): string[] {
		try {
			const saved = JSON.parse(localStorage.getItem(FREQUENT_KEY) ?? 'null');
			if (Array.isArray(saved)) return saved;
		} catch {}
		return DEFAULT_FREQUENT;
	}

	function rememberFrequent(name: string) {
		const next = [name, ...readFrequent().filter((n) => n !== name)].slice(0, ROW_SIZE * 3);
		try {
			localStorage.setItem(FREQUENT_KEY, JSON.stringify(next));
		} catch {}
	}

	function chunk<T>(items: T[], size: number): T[][] {
		const rows: T[][] = [];
		for (let i = 0; i < items.length; i += size) rows.push(items.slice(i, i + size));
		return rows;
	}

	$effect(() => {
		let active = true;
		directory.searchCustomEmoji?.(q).then((list) => active && (custom = list));
		return () => {
			active = false;
		};
	});

	// placed against whatever opened it, on whichever side fits (emoji-picker.css)
	const uid = $props.id();
	const anchorName = `--emoji-picker-${uid}`;
	onMount(() => {
		const anchor =
			root?.parentElement?.querySelector<HTMLElement>('[data-qa="emoji_toolbar_button"]') ?? root?.parentElement;
		anchor?.style.setProperty('anchor-name', anchorName);
		return () => anchor?.style.removeProperty('anchor-name');
	});

	onMount(() => {
		const onDown = (event: MouseEvent) => {
			const target = event.target as Element;
			if (!root?.contains(target) && !target.closest?.('[data-qa="emoji_toolbar_button"]')) onClose();
		};
		document.addEventListener('mousedown', onDown);
		return () => document.removeEventListener('mousedown', onDown);
	});

	const sections: Section[] = $derived.by(() => {
		if (q) {
			const results = [
				...custom.filter((e) => !getStandardEmoji(e.name)).map(fromCustom),
				...searchStandardEmoji(q, 300).map(fromStandard)
			];
			return [{ label: 'Search Results', emoji: results }];
		}
		const frequent = readFrequent()
			.map((name) => {
				const standard = getStandardEmoji(name);
				if (standard) return fromStandard(standard);
				const url = directory.getCustomEmoji(name);
				return url ? fromCustom({ name, url }) : null;
			})
			.filter((e): e is PickerEmoji => !!e);
		const list: Section[] = [{ label: 'Frequently Used', emoji: frequent }];
		for (const tab of EMOJI_PICKER_TABS) {
			if (!tab.categories) continue;
			const categories = tab.categories;
			list.push({
				label: tab.label,
				emoji: standardEmojiList.filter((e) => categories.includes(e.category)).map(fromStandard)
			});
		}
		list.push({ label: 'Custom', emoji: custom.filter((e) => !getStandardEmoji(e.name)).map(fromCustom) });
		return list.filter((s) => s.emoji.length);
	});

	// cycling color index per emoji (data-color-index)
	const rows = $derived.by(() => {
		let colorIndex = 0;
		return sections.map((section) => ({
			label: section.label,
			rows: chunk(section.emoji, ROW_SIZE).map((row) => row.map((emoji) => ({ emoji, color: colorIndex++ % 6 })))
		}));
	});

	function pick(emoji: PickerEmoji) {
		rememberFrequent(emoji.name);
		onPick(emoji.name);
	}

	function scrollToSection(label: string) {
		query = '';
		requestAnimationFrame(() => {
			const heading = scroller?.querySelector<HTMLElement>(`[data-section="${CSS.escape(label)}"]`);
			if (scroller && heading) scroller.scrollTop = heading.offsetTop;
		});
	}

	function onscroll(event: UIEvent & { currentTarget: HTMLDivElement }) {
		const el = event.currentTarget;
		let label: string | undefined = sections[0]?.label;
		for (const heading of el.querySelectorAll<HTMLElement>('[data-section]')) {
			if (heading.offsetTop <= el.scrollTop + 1) label = heading.dataset.section;
		}
		if (label) current = label;
	}

	const activeTab = $derived(q ? 'Frequently Used' : current);

	function autofocus(node: HTMLElement) {
		node.focus();
	}
</script>

<div bind:this={root} class="c-simple_emoji_picker_anchor" style:position-anchor={anchorName}>
	<div
		class="p-emoji_picker c-menu p-emoji_picker--style-v2"
		data-qa="emoji-picker"
		role="dialog"
		aria-label="Emoji picker"
		tabindex="-1"
		onmousedown={(event) => event.target instanceof HTMLInputElement || event.preventDefault()}
	>
		<div class="p-emoji_picker__content">
			<div role="presentation" class="p-emoji_picker__group_tabs p-emoji_picker__group_tabs--slack-kit-tabs">
				<div role="none">
					<div
						role="tablist"
						class="p-emoji_picker__group_tabs-menu c-tabs__tab_menu"
						aria-orientation="horizontal"
						aria-label="Category"
					>
						{#each EMOJI_PICKER_TABS as tab (tab.label)}
							{@const isActive = tab.label === activeTab}
							<button
								type="button"
								role="tab"
								aria-label={tab.label}
								aria-selected={isActive}
								tabindex={isActive ? 0 : -1}
								data-qa={tab.qa}
								class="c-button-unstyled p-emoji_picker__group_tab c-tabs__tab js-tab{isActive
									? ' p-emoji_picker__group_tab--active p-emoji_picker__group_tab--emoji-a11y c-tabs__tab--active'
									: ''}"
								onclick={() => scrollToSection(tab.label)}
							>
								<span class="c-tabs__tab_content">
									<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" data-5jx="true" aria-hidden="true">
										<path
											fill="currentColor"
											fill-rule={tab.evenOdd ? 'evenodd' : undefined}
											clip-rule={tab.evenOdd ? 'evenodd' : undefined}
											d={tab.path}
										/>
									</svg>
								</span>
							</button>
						{/each}
					</div>
				</div>
			</div>
			<div class="p-emoji_picker__input_container">
				<input
					type="text"
					class="c-input_text p-emoji_picker__input"
					placeholder="Search all emoji"
					aria-label="Search all emoji"
					bind:value={query}
					onkeydown={(e) => {
						if (e.key === 'Escape') onClose();
						const first = sections[0]?.emoji[0];
						if (e.key === 'Enter' && first) pick(first);
					}}
					use:autofocus
				/>
			</div>
			<div class="p-emoji_picker__list_container">
				<div class="p-emoji_picker__sticky_header">
					<div class="p-emoji_picker__heading p-emoji_picker__heading--emoji-14-a11y">
						<span>{q ? 'Search Results' : current}</span>
					</div>
				</div>
				<div class="p-emoji_picker__list">
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<div bind:this={scroller} class="p-emoji_picker__list_scroller" {onscroll}>
						{#each rows as section (section.label)}
							<div class="p-emoji_picker__row" data-section={section.label}>
								<span class="p-emoji_picker__heading p-emoji_picker__heading--emoji-14-no-bg">{section.label}</span>
							</div>
							{#each section.rows as row (row[0].emoji.name)}
								<div class="p-emoji_picker__row">
									{#each row as { emoji, color } (emoji.name)}
										<button
											type="button"
											class="c-link--button p-emoji_picker__list_item p-emoji_picker__list_item--a11y-not-selected"
											aria-label="{emoji.name} emoji"
											data-color-index={color}
											onmouseenter={() => (hovered = emoji)}
											onclick={() => pick(emoji)}
										>
											<img class="c-emoji c-emoji__medium" src={emoji.url} alt={emoji.name} loading="lazy" />
										</button>
									{/each}
								</div>
							{/each}
						{/each}
						{#if !sections.length}
							<div class="p-emoji_picker__row">
								<span class="p-emoji_picker__heading p-emoji_picker__heading--emoji-14-no-bg">No emoji found</span>
							</div>
						{/if}
					</div>
				</div>
			</div>
		</div>
		<div
			class="p-emoji_picker__footer{hovered ? ' p-emoji_picker__footer--previewing' : ''}"
			data-qa="emoji_picker__footer"
		>
			<div>
				<div class="p-emoji_picker__preview">
					{#if hovered}
						<span class="p-emoji_picker__preview_img">
							<img class="c-emoji c-emoji__large" src={hovered.largeUrl} alt={hovered.name} />
						</span>
						<div class="p-emoji_picker__preview_text p-emoji_picker__preview_text--shortened">
							<span>{hovered.name}</span>
							<br />
							<span class="p-emoji_picker__preview_aliases">{hovered.aliases.map((a) => `:${a}:`).join(' ')}</span>
						</div>
					{/if}
				</div>
			</div>
		</div>
	</div>
</div>
