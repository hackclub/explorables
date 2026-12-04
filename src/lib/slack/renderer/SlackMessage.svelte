<script lang="ts">
	import { getDirectory } from '../shared/directory.svelte';
	import type { SlackMessage } from '../shared/types';
	import Blocks from './Blocks.svelte';
	import { formatTime, fullTimestamp, tsToDate } from './dates';
	import EditedLabel from './EditedLabel.svelte';
	import Emoji from './Emoji.svelte';
	import { isUserTokenPost, senderName } from './grouping';
	import Missing from './Missing.svelte';
	import Mrkdwn from './Mrkdwn.svelte';
	import { getRendererOptions } from './options.svelte';

	const SUPPORTED = new Set(['rich_text', 'header', 'divider', 'section', 'context']);

	/** one message row: avatar, sender, timestamp and content; `adjacent` draws slack's compact continuation */
	let { message, adjacent = false }: { message: SlackMessage; adjacent?: boolean } = $props();

	const directory = getDirectory();
	const options = getRendererOptions();
	let hovered = $state(false);

	const user = $derived(message.user ? directory.getUser(message.user) : undefined);
	const isBot = $derived(
		(!!message.bot_id && !isUserTokenPost(message)) || !!(message.user && directory.getUser(message.user)?.isBot)
	);
	const name = $derived(senderName(message, directory));
	const hasBlocks = $derived(message.blocks?.some((b) => SUPPORTED.has(b.type)));
	const richOnly = $derived(
		!!message.blocks?.length &&
			message.blocks.every((b) => b.type === 'rich_text' || b.type === 'header' || b.type === 'divider')
	);
	const editedTs = $derived(message.edited?.ts);
	const icons = $derived(isUserTokenPost(message) ? undefined : (message.icons ?? message.bot_profile?.icons));
	const avatarSrc = $derived(user?.avatarUrl ?? icons?.image_48 ?? icons?.image_72 ?? icons?.image_36);
	const date = $derived(tsToDate(message.ts));
	const tip = $derived(fullTimestamp(date, { time24: options.time24 }));
</script>

{#snippet timestamp(compact: boolean)}
	<!-- svelte-ignore a11y_missing_attribute -->
	<a aria-label={tip} title={tip} data-ts={message.ts} class="c-link c-timestamp">
		<span class="c-timestamp__label">
			{formatTime(date, { time24: options.time24, meridiem: !compact && !options.time24 })}
		</span>
	</a>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	role="presentation"
	class="c-message_kit__background{hovered
		? ' c-message_kit__background--hovered'
		: ''} p-message_pane_message__message c-message_kit__message"
	data-msg-ts={message.ts}
	onmouseenter={() => (hovered = true)}
	onmouseleave={() => (hovered = false)}
>
	<div
		role="document"
		aria-roledescription="message"
		class="c-message_kit__hover{hovered ? ' c-message_kit__hover--hovered' : ''}"
	>
		<div
			class="c-message_kit__actions c-message_kit__actions--{adjacent ? 'above' : 'default'}"
			style="position: relative"
		>
			<div class="c-message_kit__gutter">
				<div role="presentation" class="c-message_kit__gutter__left">
					{#if adjacent}
						<div
							class="p-message_pane_message__compact_timestamp p-message_pane_message__compact_timestamp--light p-message_pane_message__compact_timestamp--adjacent"
						>
							{@render timestamp(true)}
						</div>
					{:else if !user?.avatarUrl && icons?.emoji}
						<span class="c-message_kit__avatar c-avatar" style="height: 36px; width: 36px">
							<Emoji name={icons.emoji} large />
						</span>
					{:else if !avatarSrc}
						<span
							class="c-message_kit__avatar c-avatar c-avatar--no_image"
							style="height: 36px; width: 36px; --avatar-image-size: 36px"
						></span>
					{:else}
						<span class="c-message_kit__avatar c-avatar" style="height: 36px; width: 36px">
							<span class="c-base_icon__width_only_container" style="height: 36px; width: 36px">
								<img
									class="c-base_icon c-base_icon--image"
									aria-hidden="true"
									alt=""
									src={avatarSrc}
									style="width: 36px"
								/>
							</span>
						</span>
					{/if}
				</div>
				<div role="presentation" class="c-message_kit__gutter__right">
					{#if !adjacent}
						<span class="c-message__sender c-message_kit__sender" data-stringify-text={name}>
							{#if name}<button class="c-link--button c-message__sender_button" type="button">
									{name}
								</button>{:else}<Missing width={120} />{/if}
							{#if isBot}<span class="margin_left_25"><span class="c-app_badge">APP</span></span>{/if}
						</span>
						{'  '}
						{@render timestamp(false)}
						<br />
					{/if}
					{#if hasBlocks}
						<div class="c-message_kit__blocks{richOnly ? ' c-message_kit__blocks--rich_text' : ''}">
							<div class="c-message__message_blocks">
								<Blocks blocks={message.blocks} {editedTs} />
							</div>
						</div>
					{:else}
						<span class="c-message_kit__text" dir="auto">
							<Mrkdwn text={message.text ?? ''} wrap={false} />
							{#if editedTs}<EditedLabel {editedTs} />{/if}
						</span>
					{/if}
				</div>
			</div>
		</div>
	</div>
</div>
