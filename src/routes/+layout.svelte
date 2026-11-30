<script lang="ts">
	import '#lib/styles/application.css';
	import '#lib/styles/tokens.css';
	import { page } from '$app/state';
	import { Program } from '#lib/program.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<div class={['site', { wide: page.data.wide }]}>
	{@render children()}

	<!-- (The landing page has its own footer, with these links too: LandingFooter. The link preview has none.) -->
	{#if page.route.id !== '/[[panel=stickers]]' && page.route.id !== '/og-image'}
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
