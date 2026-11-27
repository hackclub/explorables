<script lang="ts">
	import { page } from '$app/state';
	import { Program } from '#lib/program.ts';
</script>

<header>
	<nav aria-label="Account">
		<a href="/">{Program.NAME}</a>
		<ul>
			{#if page.data.isAdmin}<li><a href="/admin">Admin</a></li>{/if}
			<li><a href="/status">Status</a></li>
			{#if page.data.user}
				<li>
					<form method="post" action="/logout"><button type="submit">Log out</button></form>
				</li>
			{/if}
		</ul>
	</nav>
</header>
