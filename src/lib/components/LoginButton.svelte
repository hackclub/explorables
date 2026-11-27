<script lang="ts">
	import { page } from '$app/state';

	// "Log in with Hack Club": a POST to /auth/hackclub, which sends the browser to Hack Club Auth and back to
	// `returnTo`. A POST (not a link) so another site can't start a login in your browser.
	let { label = 'Log in with Hack Club', returnTo = page.url.pathname }: { label?: string; returnTo?: string } =
		$props();
</script>

{#if page.data.hcaConfigured}
	<form class="login" method="post" action="/auth/hackclub">
		<input type="hidden" name="origin" value={returnTo} />
		<button type="submit">{label}</button>
	</form>
{:else}
	<p>Logging in isn't set up yet.</p>
{/if}
