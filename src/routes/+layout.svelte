<script lang="ts">
	import '#lib/styles/application.css';
	import '#lib/styles/tokens.css';
	import { page } from '$app/state';
	import { Program } from '#lib/program.ts';
	import clouds from '#lib/assets/images/landing/clouds.png?format=webp';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	const FULL_BLEED = ['/[[panel=stickers]]', '/og-image', '/educator-guide', '/educator-workshop'];
	const plain = $derived(!FULL_BLEED.includes(page.route.id ?? ''));
</script>

<div class={['site', { wide: page.data.wide, plain }]} style:--clouds="url({clouds})">
	{@render children()}

	{#if plain}
		<footer>
			<nav aria-label="Hack Club">
				<ul>
					{#each Program.FOOTER_LINKS as [label, href] (href)}<li>
							<a {href} target="_blank" rel="noopener">{label}</a>
						</li>{/each}
				</ul>
			</nav>
		</footer>
	{/if}
</div>
