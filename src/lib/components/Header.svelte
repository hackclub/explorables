<script lang="ts">
	// The plain pages' header: the logo home, then the account links.
	import { page } from '$app/state';
	import Logo from '#lib/components/Logo.svelte';
</script>

<header>
	<nav aria-label="Account">
		<Logo class="header-logo" />
		<ul>
			{#if page.data.isAdmin}<li><a href="/admin">Admin</a></li>{/if}
			<li><a href="/status">Your signup</a></li>
			{#if page.data.user}
				<li>
					<form method="post" action="/logout"><button type="submit">Log out</button></form>
				</li>
			{/if}
		</ul>
	</nav>
</header>
