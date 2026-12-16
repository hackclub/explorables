<script lang="ts">
	import { getStandardEmoji, standardEmojiUrl } from '../shared/emoji';
	import type { AutocompleteController, AutocompleteResult, AutocompleteState } from '../texty/autocomplete';
	import { hashPath, lockPath, userGroupsPath } from './icons';

	/** autocomplete menu drawn above the match */
	let { controller }: { controller: AutocompleteController } = $props();

	const MENU_LABELS = { member: 'Users', channel: 'Channels', emoji: 'Emoji' } as const;

	// svelte-ignore state_referenced_locally
	let snapshot = $state.raw<AutocompleteState>(controller.getState());
	$effect(() => {
		snapshot = controller.getState();
		return controller.subscribe(() => (snapshot = controller.getState()));
	});

	/** scroll the selected row into view */
	function reveal(node: HTMLElement, selected: boolean) {
		if (selected) node.scrollIntoView?.({ block: 'nearest' });
		return { update: (isSelected: boolean) => isSelected && node.scrollIntoView?.({ block: 'nearest' }) };
	}

	function entityClass(base: string, isSelected: boolean) {
		return `${base} c-base_list_entity c-base_list_entity--small${isSelected ? ' c-base_list_entity--highlight-dark' : ''}`;
	}

	function emojiImage(result: AutocompleteResult) {
		if (result.item.url) return result.item.url;
		const emoji = getStandardEmoji(result.item.id);
		return emoji ? standardEmojiUrl(emoji) : '';
	}

	function ariaLabel(type: string, result: AutocompleteResult) {
		const { item } = result;
		if (type === 'channel') return item.name;
		if (item.is_broadcast_keyword) return undefined;
		if (item.is_usergroup) return `@${item.handle}`;
		return item.realName && item.realName !== item.name ? `${item.realName}, @${item.name}` : item.name;
	}
</script>

{#snippet icon(path: string, qa: string)}
	<svg
		xmlns="http://www.w3.org/2000/svg"
		viewBox="0 0 20 20"
		data-5jx="true"
		data-qa={qa}
		aria-hidden="true"
		style="--s: 18px"
	>
		<path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d={path} />
	</svg>
{/snippet}

{#snippet truncate(content: import('svelte').Snippet)}
	<span class="c-truncate c-truncate--break_words" style="--sk_truncate-lines: 1; word-break: break-all">
		{@render content()}
	</span>
{/snippet}

{#if snapshot.isOpen && snapshot.type && snapshot.anchor}
	{@const type = snapshot.type}
	{@const anchor = snapshot.anchor}
	<div
		class="c-popover__content c-texty_autocomplete__popover"
		role="presentation"
		style="position: fixed; left: {anchor.left - 17}px; bottom: {window.innerHeight - anchor.top + 7}px"
	>
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			data-qa="texty_autocomplete_menu"
			class="c-texty_autocomplete c-texty_autocomplete--container-background c-texty_autocomplete--{type}"
			onmousedown={(e) => e.preventDefault()}
		>
			<div class="c-texty_autocomplete__body">
				<ul class="c-texty_autocomplete__results" id="chat_input_tab_ui" role="listbox" aria-label={MENU_LABELS[type]}>
					{#each snapshot.results as result, index (result.item.id)}
						{@const { item } = result}
						{@const isSelected = index === snapshot.selectedIndex}
						{@const isPseudoSelected = index === 0 && snapshot.selectedIndex === undefined}
						{@const isBroadcast = type === 'member' && !!item.is_broadcast_keyword}
						<!-- svelte-ignore a11y_click_events_have_key_events -->
						<li
							role="option"
							aria-selected={isSelected}
							class="tab_complete_ui_item c-texty_autocomplete__result c-texty_autocomplete__result--small{isPseudoSelected
								? ' c-texty_autocomplete__result--pseudo-selected'
								: ''}{isSelected ? ' c-texty_autocomplete__result--selected' : ''}{isBroadcast
								? ' c-texty_autocomplete__result--broadcasted'
								: ''}"
							data-qa="tab_complete_ui_item"
							id="tab_complete_ui_item_{index}"
							tabindex="-1"
							aria-label={ariaLabel(type, result)}
							use:reveal={isSelected}
							onmousemove={() => !isSelected && controller.setSelectedIndex(index)}
							onmousedown={(e) => e.preventDefault()}
							onclick={() => controller.select(index)}
						>
							{#if type === 'emoji'}
								{@const highlighted = new Set(result.emojiMatchIndices ?? [])}
								<img
									aria-label="{item.name.replace(/_/g, ' ')} emoji"
									alt=":{item.name}:"
									class="c-emoji c-emoji__medium c-texty_autocomplete__result_emoji"
									data-qa="emoji"
									data-stringify-type="emoji"
									data-stringify-emoji=":{item.name}:"
									src={emojiImage(result)}
								/>
								<span class="c-texty_autocomplete__result_name overflow_ellipsis" translate="no">
									:{#each item.name.split('') as char, i (i)}{#if highlighted.has(i)}<span
												class="c-texty_autocomplete__result_highlight"
											>
												{char}
											</span>{:else}{char}{/if}{/each}:
								</span>
							{:else if type === 'channel'}
								<div class={entityClass('', isSelected)}>
									<div class="c-base_list_entity__primary_content">
										<div
											class="c-small_channel_entity c-base_entity c-base_entity--small c-base_entity--has-avatar"
											data-qa="small_channel_entity"
										>
											<span
												class="c-channel_icon c-small_channel_entity__icon"
												data-channel-type-icon={item.isPrivate ? 'lock' : 'channel'}
											>
												{@render icon(item.isPrivate ? lockPath : hashPath, item.isPrivate ? 'lock' : 'channel')}
											</span>
											<div class="c-base_entity__text-contents">
												<span class="c-base_entity__text">
													{#snippet name()}
														<span class="c-small_channel_entity__content">
															<span class="c-channel_entity__name c-channel_entity__name--bold">{item.name}</span>
														</span>
													{/snippet}
													{@render truncate(name)}
												</span>
											</div>
										</div>
									</div>
								</div>
							{:else if item.is_broadcast_keyword}
								<div class={entityClass('', isSelected)}>
									<div class="c-base_list_entity__primary_content">
										<div
											class="c-base_entity c-base_entity--small"
											data-id={item.id}
											data-sk="small_broadcast_list_entity"
										>
											<div class="c-base_entity__text-contents">
												<span class="c-base_entity__text">
													{#snippet label()}
														<span class="c-broadcast_entity__label">@{item.name}</span>{item.description}
													{/snippet}
													{@render truncate(label)}
												</span>
											</div>
										</div>
									</div>
								</div>
							{:else if item.is_usergroup}
								<div class={entityClass('c-small_user_group_list_entity', isSelected)}>
									<div class="c-base_list_entity__primary_content">
										<div
											class="c-base_entity c-base_entity--small c-base_entity--has-avatar"
											data-usergroup-id={item.id}
										>
											<span class="margin_right_50">{@render icon(userGroupsPath, 'user-groups')}</span>
											<div class="c-base_entity__text-contents">
												<span class="c-base_entity__text">
													{#snippet group()}
														<span class="c-user_group__name c-small_user_group__name">
															@{item.handle}
														</span>{#if item.realName && item.realName !== item.handle}<span
																class="c-small_user_group__team"
															>
																{item.realName}
															</span>{/if}
													{/snippet}
													{@render truncate(group)}
												</span>
											</div>
										</div>
									</div>
								</div>
							{:else}
								{@const secondary = item.realName && item.realName !== item.name ? item.realName : undefined}
								<div class={entityClass('c-small_member_list_entity', isSelected)}>
									<div class="c-base_list_entity__primary_content">
										<div
											class="c-member c-member--small c-base_entity c-base_entity--small c-base_entity--has-avatar"
											data-qa="small_member_entity"
											data-sk="small_member_entity"
										>
											<span
												class="c-base_entity__avatar c-avatar"
												data-qa="member-entity__avatar"
												style="height: 20px; width: 20px; --avatar-image-size: 20px"
											>
												<span class="c-base_icon__width_only_container" style="height: 20px; width: 20px">
													{#if item.avatarUrl}
														<img
															class="c-base_icon c-base_icon--image"
															aria-hidden="true"
															alt=""
															src={item.avatarUrl}
															style="width: 20px"
														/>
													{/if}
												</span>
											</span>
											<div class="c-base_entity__text-contents">
												<span class="c-member__primary_content">
													<span
														class="c-member__member-name c-member_name c-base_entity__text"
														data-qa="member-entity__primary-name"
													>
														{#snippet memberName()}
															<strong data-qa="member_name">
																{item.name}{#if item.isBot}<span
																		data-qa="member_name__app"
																		class="c-member_name__indicator c-app_badge"
																		data-stringify-suffix=" "
																	>
																		APP
																	</span>{/if}
															</strong>
														{/snippet}
														{@render truncate(memberName)}
													</span>
													{#if secondary}
														<span
															class="c-member__secondary-name c-base_entity__text"
															data-qa="member-entity__secondary-name"
														>
															{#snippet secondaryName()}{secondary}{/snippet}
															{@render truncate(secondaryName)}
														</span>
													{/if}
												</span>
											</div>
										</div>
									</div>
								</div>
							{/if}
							{#if isPseudoSelected}
								<div aria-hidden="true" class="c-search_autocomplete__shortcut_hint">
									<div aria-hidden="false" aria-label="enter" class="c-texty_autocomplete__key_hint" role="img">
										Enter
									</div>
								</div>
							{/if}
						</li>
					{/each}
				</ul>
			</div>
		</div>
	</div>
{/if}

<style>
	/* the site's global li rules (overflow-wrap: anywhere) would squeeze the shortcut hint into two lines */
	li {
		overflow-wrap: normal;
		text-wrap: initial;
	}
</style>
