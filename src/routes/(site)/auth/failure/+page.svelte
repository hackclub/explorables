<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import LoginButton from '#lib/components/LoginButton.svelte';
</script>

<Head title="Log in" />
<h1>Log in</h1>
<p>Login cancelled.</p>
<LoginButton label="Try again" returnTo="/status" />
