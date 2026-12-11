<script lang="ts">
	import '#lib/styles/application.css';
	import '#lib/styles/tokens.css';
	import { dev } from '$app/env';
	import { page } from '$app/state';
	import DevPanel from '#lib/components/DevPanel.svelte';
	import { Program } from '#lib/program.ts';
	import cloudsAvif from '#lib/assets/images/landing/clouds.png?format=avif&quality=60';
	import cloudsWebp from '#lib/assets/images/landing/clouds.png?format=webp';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	const FULL_BLEED = ['/[[panel=landing]]', '/og-image', '/educator-guide', '/educator-workshop'];
	const plain = $derived(!page.data.fullBleed && !FULL_BLEED.includes(page.route.id ?? ''));
</script>

<div
	class={['site', { wide: page.data.wide, plain }]}
	style:--clouds-webp="url({cloudsWebp})"
	style:--clouds-avif="image-set(url({cloudsAvif}) type('image/avif'), url({cloudsWebp}) type('image/webp'))"
>
	{@render children()}
	{#if dev && page.data.user}<DevPanel />{/if}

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
