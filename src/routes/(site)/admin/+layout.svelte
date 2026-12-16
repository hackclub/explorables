<script lang="ts">
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	const LINKS = [
		['/admin', 'Overview'],
		['/admin/people', 'People'],
		['/admin/projects', 'Projects'],
		['/admin/teachers', 'Teachers']
	] as const;
</script>

<div class="admin">
	{#if !page.error}
		<nav class="admin-nav" aria-label="Admin">
			{#each LINKS as [href, label] (href)}
				<a {href} aria-current={page.url.pathname === href ? 'page' : undefined}>{label}</a>
			{/each}
		</nav>
	{/if}
	{@render children()}
</div>

<style>
	/* short and long pages keep the same width whether or not they scroll */
	:global(html:has(.admin)) {
		scrollbar-gutter: stable;
	}
	.admin-nav,
	.admin :global(.admin-tabs) {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.25rem;
		margin-bottom: 1rem;
	}
	.admin-nav {
		font-weight: 700;
	}
	.admin-nav a[aria-current='page'],
	.admin :global(.admin-tabs a[aria-current='page']) {
		color: inherit;
		text-decoration: none;
	}
	.admin :global(h1) {
		margin-block: 0 1rem;
	}
	.admin :global(table) {
		width: auto;
		font-size: 0.875rem;
		background: #fff;
	}
	.admin :global(:is(th, td)) {
		padding: 0.3rem 0.6rem;
		vertical-align: middle;
		white-space: nowrap;
	}
	.admin :global(td.admin-wrap) {
		min-width: 14rem;
		max-width: 24rem;
		white-space: normal;
	}
	.admin :global(td.admin-center) {
		text-align: center;
	}
	.admin :global(td input[type='checkbox']) {
		margin: 0;
	}
</style>
