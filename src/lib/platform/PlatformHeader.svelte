<script lang="ts">
	import { page } from '$app/state';
	import Logo from '#lib/components/Logo.svelte';
	import { GUITAR_TOGGLE, tap } from '#lib/sounds.ts';
	import Avatar from './Avatar.svelte';
	import NewProjectButton from './NewProjectButton.svelte';

	const NAV = [
		['Explore', '/explore'],
		['My projects', '/projects'],
		['Prizes', '/prizes'],
		['Information', '/resources']
	] as const;

	const me = $derived(page.data.me as { username: string; slackId: string | null } | null);
	let menu: HTMLDetailsElement | undefined = $state();
	// each page renders its own header, so hold hover motion until the pointer moves instead of replaying it on arrival
	let settled = $state(false);
	$effect(() => {
		const settle = () => (settled = true);
		addEventListener('pointermove', settle, { once: true });
		addEventListener('pointerdown', settle, { once: true });
		return () => {
			removeEventListener('pointermove', settle);
			removeEventListener('pointerdown', settle);
		};
	});
	function escape(event: KeyboardEvent) {
		if (event.key !== 'Escape' || !menu?.open) return;
		event.preventDefault();
		menu.open = false;
		menu.querySelector('summary')?.focus();
		tap(GUITAR_TOGGLE.off);
	}

	$effect(() => {
		const current = menu;
		if (!current) return;
		const close = (event: Event) => {
			if (!current.open || current.contains(event.target as Node)) return;
			current.open = false;
			tap(GUITAR_TOGGLE.off);
		};
		current.addEventListener('keydown', escape);
		document.addEventListener('click', close);
		return () => {
			current.removeEventListener('keydown', escape);
			document.removeEventListener('click', close);
		};
	});
</script>

<header class={['platform-header', { 'platform-header--arriving': !settled }]}>
	<Logo class="platform-logo" href={me ? '/about' : '/'} />
	<nav class="platform-pill platform-nav" aria-label="Explorables">
		<ul>
			{#each NAV as [label, href] (href)}
				{#if href !== '/projects' || me}
					<li>
						<a
							{href}
							aria-current={page.url.pathname === href ||
							(href === '/prizes' && page.url.pathname.startsWith('/prizes/')) ||
							(href === '/resources' && ['/tutorial', '/submission-guidelines'].includes(page.url.pathname))
								? 'page'
								: undefined}
						>
							<span>{label}</span>
						</a>
					</li>
				{/if}
			{/each}
		</ul>
	</nav>
	{#if me || page.url.pathname !== '/welcome'}
		<div class={['platform-pill platform-account', { 'platform-account--guest': !me }]}>
			{#if me}
				<NewProjectButton class="platform-new" label="New explorable" icon popover={true} />
				<a class="platform-profile" aria-label="Your profile" href="/users/{me.username}">
					<Avatar username={me.username} slackId={me.slackId} size="var(--header-avatar-size)" />
				</a>
				<details class="platform-menu" bind:this={menu}>
					<summary>
						<svg viewBox="0 0 30 30" width="30" height="30" aria-hidden="true">
							<path d="M3.5 8l11.5 11.5L26.5 8" fill="none" stroke="currentColor" stroke-width="7" />
						</svg>
						<span class="visually-hidden">Your account</span>
					</summary>
					<ul>
						<li><a href="/settings">Settings</a></li>
						{#if page.data.isAdmin}<li><a href="/admin">Admin</a></li>{/if}
						<li>
							<form method="post" action="/logout"><button type="submit">Log out</button></form>
						</li>
					</ul>
				</details>
			{:else if page.data.user}
				<a class="platform-login" href="/welcome">Set up your account</a>
			{:else}
				<form method="post" action="/auth/hackclub">
					<input type="hidden" name="next" value={`${page.url.pathname}${page.url.search}`} />
					<button class="platform-login" type="submit">Log in</button>
				</form>
			{/if}
		</div>
	{/if}
</header>
