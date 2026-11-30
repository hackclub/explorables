<script lang="ts">
	import { page } from '$app/state';

	let { label = 'Log in with Hack Club', returnTo }: { label?: string; returnTo: string } = $props();
</script>

{#if page.data.hcaConfigured}
	<form class="login" method="post" action="/auth/hackclub">
		<input type="hidden" name="origin" value={returnTo} />
		<button type="submit">{label}</button>
	</form>
{:else}
	<p>Logging in isn't set up yet.</p>
{/if}
