<script lang="ts">
	import { page } from '$app/state';
	import Logo from '#lib/components/Logo.svelte';
	import PartnerLogos from '#lib/components/PartnerLogos.svelte';

	let { inverted }: { inverted?: boolean } = $props();
</script>

<header class="landing-header">
	<Logo class="landing-logo" href={page.data.me ? '/about' : '/'} />
	<div class="landing-partners">
		<p>in partnership with</p>
		<PartnerLogos {inverted} />
	</div>
</header>
