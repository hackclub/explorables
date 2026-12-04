<script lang="ts">
	import { page } from '$app/state';
	import Logo from '#lib/components/Logo.svelte';
	import { GUITAR_TOGGLE, tap } from '#lib/sounds.ts';
	import Avatar from './Avatar.svelte';

	const NAV = [
		['Explore', '/explore'],
		['Prizes', '/prizes'],
		['Information', '/resources']
	] as const;

	const me = $derived(page.data.me as { username: string; slackId: string | null } | null);
	let menu: HTMLDetailsElement | undefined = $state();

	$effect(() => {
		const close = (event: Event) => {
			if (!menu?.open || menu.contains(event.target as Node)) return;
			menu.open = false;
			tap(GUITAR_TOGGLE.off);
		};
		document.addEventListener('click', close);
		return () => document.removeEventListener('click', close);
	});
</script>

<header class="platform-header">
	<Logo class="platform-logo" href={me ? '/about' : '/'} />
	<nav class="pill platform-nav" aria-label="Explorables">
		<ul>
			{#each NAV as [label, href] (href)}
				<li>
					<a {href} aria-current={page.url.pathname.startsWith(href) ? 'page' : undefined}><span>{label}</span></a>
				</li>
			{/each}
		</ul>
	</nav>
	<div class="pill platform-account">
		<a class="platform-new" href="/projects/new" title="New explorable">
			<span aria-hidden="true">+</span><span class="visually-hidden">New explorable</span>
		</a>
		{#if me}
			<details class="platform-menu" bind:this={menu}>
				<summary>
					<Avatar username={me.username} slackId={me.slackId} size="3rem" />
					<svg viewBox="0 0 18 12" width="18" height="12" aria-hidden="true">
						<path
							d="M2 2l7 8 7-8"
							fill="none"
							stroke="currentColor"
							stroke-width="3"
							stroke-linecap="round"
							stroke-linejoin="round"
						/>
					</svg>
					<span class="visually-hidden">Your account</span>
				</summary>
				<ul>
					<li><a href="/users/{me.username}">Profile</a></li>
					<li><a href="/projects">My projects</a></li>
					<li><a href="/settings">Settings</a></li>
					<li>
						<form method="post" action="/logout"><button type="submit">Log out</button></form>
					</li>
				</ul>
			</details>
		{:else if page.data.user}
			<a class="platform-login" href="/welcome">Pick a username</a>
		{:else}
			<form method="post" action="/auth/hackclub">
				<input type="hidden" name="origin" value={page.url.pathname + page.url.search} />
				<button class="platform-login" type="submit">Log in</button>
			</form>
		{/if}
	</div>
</header>
