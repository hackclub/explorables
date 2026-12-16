<script lang="ts">
	import { enhance } from '$app/forms';
	import Head from '#lib/components/Head.svelte';
	import EasternTime from '#lib/components/EasternTime.svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import type { SourceNode } from '#lib/sources.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const n = $derived(data.numbers);

	// groups start open, so each source shows; where on it people came from opens on click
	// svelte-ignore state_referenced_locally
	const open = new SvelteSet(data.sources.map((group) => group.key));
	const shown = $derived.by(() => {
		const rows: { node: SourceNode; depth: number }[] = [];
		const walk = (nodes: SourceNode[], depth: number) => {
			for (const node of nodes) {
				rows.push({ node, depth });
				if (open.has(node.key)) walk(node.children, depth + 1);
			}
		};
		walk(data.sources, 0);
		return rows;
	});
	const total = $derived(
		data.sources.reduce(
			(sum, g) => ({
				people: sum.people + g.people,
				welcomed: sum.welcomed + g.welcomed,
				newcomers: sum.newcomers + g.newcomers
			}),
			{ people: 0, welcomed: 0, newcomers: 0 }
		)
	);
</script>

<Head title="Admin" />
<h1>Admin</h1>

<div class="table-scroll">
	<table class="admin-counts">
		<tbody>
			<tr><th>People</th><td><a href="/admin/people">{n.people}</a></td></tr>
			<tr><th>RSVP'd, never logged in</th><td><a href="/admin/people?show=rsvps">{n.rsvp_only}</a></td></tr>
			<tr><th>Logged in, didn't finish welcome</th><td><a href="/admin/people?show=logins">{n.logins_only}</a></td></tr>
			<tr><th>Finished welcome</th><td><a href="/admin/people?show=welcomed">{n.welcomed}</a></td></tr>
			<tr><th>Pioneers</th><td><a href="/admin/people?show=pioneers">{n.pioneers}</a></td></tr>
			<tr><th>Drafts</th><td><a href="/admin/projects?show=drafts">{n.projects.drafts}</a></td></tr>
			<tr><th>Ready to ship</th><td><a href="/admin/projects?show=ready">{n.projects.ready}</a></td></tr>
			<tr><th>Awaiting review</th><td><a href="/admin/projects">{n.projects.review}</a></td></tr>
			<tr><th>Reviewed</th><td><a href="/admin/projects?show=reviewed">{n.projects.reviewed}</a></td></tr>
			<tr><th>Teachers</th><td><a href="/admin/teachers">{n.teachers}</a></td></tr>
		</tbody>
	</table>
</div>

<h2>Sources</h2>
<div class="table-scroll">
	<table class="admin-sources">
		<thead><tr><th>Source</th><th>People</th><th>Finished welcome</th><th>New to Hack Club</th></tr></thead>
		<tbody>
			{#each shown as { node, depth } (node.key)}
				<tr class={['admin-source', `admin-source--depth-${depth}`, { 'admin-source--raw': node.raw }]}>
					<th scope="row" style:padding-left="{0.5 + depth * 1.5}rem">
						{#if node.children.length}
							<button
								type="button"
								class="admin-source-toggle"
								aria-expanded={open.has(node.key)}
								onclick={() => (open.has(node.key) ? open.delete(node.key) : open.add(node.key))}
							>
								<span class="admin-source-caret" aria-hidden="true"></span>{node.label}
							</button>
						{:else if node.raw}
							<span class="admin-source-raw">{node.label}</span>
						{:else}
							{node.label}
						{/if}
					</th>
					<td>{node.people}</td>
					<td>{node.welcomed}</td>
					<td>{node.newcomers}</td>
				</tr>
			{/each}
		</tbody>
		<tfoot>
			<tr>
				<th scope="row">Everyone</th>
				<td>{total.people}</td>
				<td>{total.welcomed}</td>
				<td>{total.newcomers}</td>
			</tr>
		</tfoot>
	</table>
</div>

{#if data.airtable !== undefined}
	<h2>Airtable</h2>
	<form method="post" action="?/sync" use:enhance>
		<p>
			{#if !data.airtable}Not synced yet.
			{:else if data.airtable.problem}Failed <EasternTime at={data.airtable.at} />: {data.airtable.problem}
			{:else if data.airtable.result}
				{@const { people, teachers, missingEmail } = data.airtable.result}
				{data.airtable.dryRun ? 'Dry run' : 'Synced'}
				<EasternTime at={data.airtable.at} />. People +{people.created}
				~{people.updated} -{people.deleted}, teachers +{teachers.created} ~{teachers.updated} -{teachers.deleted}.
				{#if missingEmail.length}No email: {missingEmail.join(', ')}.{/if}
			{/if}
		</p>
		<button class="platform-button platform-button--small">Sync now</button>
		<button class="platform-button platform-button--small" name="dry" value="1">Dry run</button>
	</form>
{/if}

<style>
	.admin-sources th[scope='row'] {
		font-weight: 400;
	}
	.admin-sources :is(.admin-source--depth-0, tfoot tr) :is(th[scope='row'], td) {
		font-weight: 700;
	}
	/* a plain text toggle, not one of the page's lifting magenta buttons */
	.admin-source-toggle {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0;
		border: 0;
		background: none;
		box-shadow: none;
		color: inherit;
		font: inherit;
		translate: none;
		cursor: pointer;
	}
	.admin-source-caret {
		border-block: 0.3rem solid transparent;
		border-inline-start: 0.45rem solid currentColor;
		transition: rotate 120ms;
	}
	.admin-source-toggle[aria-expanded='true'] .admin-source-caret {
		rotate: 90deg;
	}
	/* exactly what was stored, so it reads as data rather than a name */
	.admin-source--raw th[scope='row'] {
		color: rgb(0 0 0 / 65%);
		font-family: var(--font-mono);
		font-size: 0.8125rem;
		white-space: normal;
		overflow-wrap: anywhere;
	}
	.admin-source-raw {
		display: block;
		margin-inline-start: 0.85rem;
	}
	/* nested leaves line up with their siblings' labels, past where a toggle's triangle sits; a top-level one lines up with Everyone */
	.admin-source:not(.admin-source--depth-0, .admin-source--raw) th[scope='row']:not(:has(button)) {
		text-indent: 0.85rem;
	}
</style>
