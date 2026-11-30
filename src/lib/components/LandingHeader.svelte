<script lang="ts">
	// The full-bleed pages' header (the landing page and /stickers): logo top left, partners top right; stacked and
	// centered on narrow screens. Styled by landing.css. `inverted` is for the magenta page: white partner logos.
	import Logo from '#lib/components/Logo.svelte';
	import PartnerLogos from '#lib/components/PartnerLogos.svelte';

	let { inverted = false }: { inverted?: boolean } = $props();
</script>

<header class="landing-header">
	<Logo class="landing-logo" />
	<div class="landing-partners">
		<p>in partnership with</p>
		<PartnerLogos {inverted} />
	</div>
</header>
