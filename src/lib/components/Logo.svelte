<script lang="ts">
	import '#lib/styles/logo.css';
	import logo from '#lib/assets/images/landing/logo.svg';
	import { Program } from '#lib/program.ts';

	let { href = '/', class: className }: { href?: string; class?: string } = $props();
</script>

<div class={['logo', className]}>
	<a {href}><img src={logo} alt={Program.NAME} width="539" height="164" /></a>
	<a href="https://hackclub.com" target="_blank" rel="noopener" class="logo-flag">
		<span class="visually-hidden">Hack Club</span>
	</a>
</div>
