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

	<footer>
		<p>
			Run by {Program.ORGANIZERS}. Questions?
			<a href="mailto:{Program.CONTACT_EMAIL}">{Program.CONTACT_EMAIL}</a>
		</p>
		<nav aria-label="Hack Club">
			<ul>
				{#each Program.FOOTER_LINKS as [label, href] (href)}<li><a {href}>{label}</a></li>{/each}
			</ul>
		</nav>
	</footer>
</div>
