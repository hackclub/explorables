<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import { page } from '$app/state';

	const me = $derived(page.data.me as { username: string } | null);
	const user = $derived(page.data.user as { email: string } | null);
	// stays on the current page instead of going to /dev, the form's page
	const stay: SubmitFunction =
		() =>
		async ({ result }) => {
			if (result.type === 'redirect') await goto(result.location, { invalidateAll: true });
			else if (result.type === 'error') alert(result.error?.message ?? 'Failed');
			else await invalidateAll();
		};
</script>

<details class="dev-panel">
	<summary>dev</summary>
	<div class="dev-body">
		<p>
			{#if !user}Logged out{:else}{user.email}{me ? ` @${me.username}` : ', no username yet'}{page.data.isAdmin
					? ', admin'
					: ''}{/if}
		</p>
		{#if !user}
			<form method="post" action="/auth/hackclub">
				<input type="hidden" name="origin" value="/welcome" />
				<button>Log in</button>
			</form>
		{:else if !me}
			<a href="/welcome">Pick a username</a>
		{/if}
		{#if me}
			<form method="post" action="/dev?/tokens" use:enhance={stay}>
				<input name="tokens" type="number" min="1" max="100" value="5" aria-label="Tokens" />
				<button>Give me tokens</button>
			</form>
			<form method="post" action="/dev?/claims" use:enhance={stay}>
				<button>Clear my prize claims</button>
			</form>
			<form method="post" action="/dev?/reset" use:enhance={stay}>
				<button class="danger">Reset my account</button>
			</form>
		{/if}
		{#if user}
			<form method="post" action="/logout"><button>Log out</button></form>
		{/if}
	</div>
</details>

<style>
	.dev-panel {
		position: fixed;
		z-index: 1000;
		right: 0.75rem;
		bottom: 0.75rem;
		font:
			0.875rem/1.3 ui-monospace,
			monospace;
	}
	summary {
		display: block;
		width: fit-content;
		margin-left: auto;
		padding: 0.35rem 0.7rem;
		border-radius: 999px;
		background: #191726;
		color: #fff;
		list-style: none;
		cursor: pointer;
		opacity: 0.6;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	.dev-panel[open] summary,
	summary:hover {
		opacity: 1;
	}
	.dev-body {
		display: grid;
		gap: 0.5rem;
		margin-bottom: 0.5rem;
		padding: 0.75rem;
		border-radius: 0.75rem;
		background: #191726;
		color: #fff;
	}
	p,
	form {
		display: flex;
		gap: 0.4rem;
		margin: 0;
	}
	input {
		width: 4rem;
		padding: 0.3rem;
		border: 0;
		border-radius: 0.4rem;
		font: inherit;
	}
	button,
	a {
		flex: 1;
		text-align: center;
		text-decoration: none;
		padding: 0.4rem 0.7rem;
		border: 0;
		border-radius: 0.4rem;
		background: #fff;
		color: #191726;
		font: inherit;
		cursor: pointer;
	}
	.danger {
		background: #e11970;
		color: #fff;
	}
</style>
