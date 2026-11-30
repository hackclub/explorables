<script lang="ts">
	// The full-bleed pages' header (the landing page and /stickers): logo top left, partners top right; stacked and
	// centered on narrow screens. Styled by landing.css. `inverted` is for the magenta page: white partner logos.
	import logo from '#lib/assets/images/landing/logo.png';
	import PartnerLogos from '#lib/components/PartnerLogos.svelte';
	import { Program } from '#lib/program.ts';

	let { inverted = false }: { inverted?: boolean } = $props();
</script>

<header class="landing-header">
	<!-- The logo's "Hack Club" banner is its own link (an overlay sized in % of the image, so it scales with it). -->
	<div class="landing-logo">
		<a href="/"><img src={logo} alt={Program.NAME} width="1078" height="328" /></a>
		<a href="https://hackclub.com" target="_blank" rel="noopener" class="landing-logo-flag">
			<span class="visually-hidden">Hack Club</span>
		</a>
	</div>
	<div class="landing-partners">
		<p>in partnership with</p>
		<PartnerLogos {inverted} />
	</div>
</header>
