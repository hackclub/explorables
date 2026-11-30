<script lang="ts">
	// The plain pages' header: the logo home, then the account links.
	import { page } from '$app/state';
	import logo from '#lib/assets/images/landing/logo.png';
	import { Program } from '#lib/program.ts';
</script>

<header>
	<nav aria-label="Account">
		<a href="/" class="header-logo"><img src={logo} alt={Program.NAME} width="1078" height="328" /></a>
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
