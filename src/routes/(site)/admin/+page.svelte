<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import EasternTime from '#lib/components/EasternTime.svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import type { SourceNode } from '#lib/sources.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const n = $derived(data.numbers);

	// groups with named sources start open; anything deeper, and the stored values, open on click
	// svelte-ignore state_referenced_locally
	const open = new SvelteSet(
		data.sources.filter((group) => group.children.some((child) => !child.raw)).map((group) => group.key)
	);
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

<div class="admin-overview">
	<section>
		<h2>People</h2>
		<table class="admin-counts">
			<tbody>
				<tr><th>Everyone</th><td><a href="/admin/people">{n.people}</a></td></tr>
				<tr><th>RSVP'd, never logged in</th><td><a href="/admin/people?show=rsvps">{n.rsvp_only}</a></td></tr>
				<tr>
					<th>Logged in, didn't finish welcome</th><td><a href="/admin/people?show=logins">{n.logins_only}</a></td>
				</tr>
				<tr><th>Finished welcome</th><td><a href="/admin/people?show=welcomed">{n.welcomed}</a></td></tr>
				<tr><th>Pioneers</th><td><a href="/admin/people?show=pioneers">{n.pioneers}</a></td></tr>
			</tbody>
		</table>
	</section>
	<section>
		<h2>Active</h2>
		<table class="admin-counts">
			<tbody>
				<tr><th>Last 24 hours</th><td>{n.active_day}</td></tr>
				<tr><th>Last 7 days</th><td>{n.active_week}</td></tr>
				<tr><th>Last 30 days</th><td>{n.active_month}</td></tr>
				<tr><th>Today (ET)</th><td>{n.active_today}</td></tr>
				<tr><th>Yesterday (ET)</th><td>{n.active_yesterday}</td></tr>
			</tbody>
		</table>
	</section>
	<section>
		<h2>Projects</h2>
		<table class="admin-counts">
			<tbody>
				<tr><th>Drafts</th><td><a href="/admin/projects?show=drafts">{n.projects.drafts}</a></td></tr>
				<tr><th>Ready to ship</th><td><a href="/admin/projects?show=ready">{n.projects.ready}</a></td></tr>
				<tr><th>Awaiting review</th><td><a href="/admin/projects">{n.projects.review}</a></td></tr>
				<tr><th>Reviewed</th><td><a href="/admin/projects?show=reviewed">{n.projects.reviewed}</a></td></tr>
			</tbody>
		</table>
	</section>
	<section>
		<h2>Teams</h2>
		<table class="admin-counts">
			<tbody>
				{#each n.teams as { size, teams } (size)}
					<tr><th>Teams of {size}</th><td>{teams}</td></tr>
				{/each}
				<tr><th>People on a team</th><td>{n.team_members}</td></tr>
			</tbody>
		</table>
	</section>
	<section>
		<h2>Teachers</h2>
		<table class="admin-counts">
			<tbody>
				<tr><th>Workshop signups</th><td><a href="/admin/teachers">{n.teachers}</a></td></tr>
			</tbody>
		</table>
	</section>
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
	<p>
		{#if !data.airtable}Airtable not synced yet.
		{:else if data.airtable.problem}Airtable sync failed <EasternTime at={data.airtable.at} />: {data.airtable.problem}
		{:else}Airtable up to date <EasternTime at={data.airtable.at} />.{#if data.airtable.result?.missingEmail.length}
				No email: {data.airtable.result.missingEmail.join(', ')}.{/if}
		{/if}
	</p>
{/if}

<style>
	.admin-overview {
		display: flex;
		flex-wrap: wrap;
		align-items: start;
		gap: 0 2.5rem;
	}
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
