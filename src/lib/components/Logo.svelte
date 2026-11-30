<script lang="ts">
	// The program's logo, linked to the site, with its "Hack Club" banner its own link to hackclub.com (an overlay sized
	// in % of the image, so it scales with it). It fills the width its parent gives it; `class` sizes and places it.
	// `href`: where the logo links (the site's home by default; absolute where it must work from a PDF).
	import '#lib/styles/logo.css';
	import logo from '#lib/assets/images/landing/logo.png';
	import { Program } from '#lib/program.ts';

	let { href = '/', class: className = '' }: { href?: string; class?: string } = $props();
</script>

<div class={['logo', className]}>
	<a {href}><img src={logo} alt={Program.NAME} width="1078" height="328" /></a>
	<a href="https://hackclub.com" target="_blank" rel="noopener" class="logo-flag">
		<span class="visually-hidden">Hack Club</span>
	</a>
</div>
