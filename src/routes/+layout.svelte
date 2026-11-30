<script lang="ts">
	import '#lib/styles/application.css';
	import '#lib/styles/tokens.css';
	import { page } from '$app/state';
	import { Program } from '#lib/program.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	const FULL_BLEED = ['/[[panel=stickers]]', '/og-image', '/educator-guide'];
</script>

<!-- plain: every page but the landing page, its link preview and the Educator Guide, which bring their own look
     (application.css). -->
<div class={['site', { wide: page.data.wide, plain: !FULL_BLEED.includes(page.route.id ?? '') }]}>
	{@render children()}

	<!-- (The landing page has its own footer, with these links too: LandingFooter. The link preview and the guide have
	     none.) -->
	{#if !FULL_BLEED.includes(page.route.id ?? '')}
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
