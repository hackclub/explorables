<script lang="ts">
	import EasternTime from '#lib/components/EasternTime.svelte';
	import Head from '#lib/components/Head.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const FIELDS = [
		['play', 'play'],
		['source', 'source'],
		['thumbnail', 'thumbnail'],
		['description', 'description']
	] as const;
	const shipped = $derived(data.tab === 'review' || data.tab === 'reviewed');
</script>

<Head title="Projects" />
<h1>Projects</h1>
<nav class="admin-tabs" aria-label="Projects">
	{#each data.tabs as tab (tab.key)}
		<a href="?show={tab.key}" aria-current={data.tab === tab.key ? 'page' : undefined}>{tab.label}</a>
	{/each}
</nav>

{#if data.projects.length === 0}
	<p>None.</p>
{:else}
	<div class="table-scroll">
		<table class="admin-projects">
			<thead>
				<tr>
					<th>Title</th><th>Team</th><th>Has</th><th>Views</th><th>{shipped ? 'Shipped' : 'Updated'}</th>
					{#if data.tab === 'reviewed'}<th>Review</th>{/if}
				</tr>
			</thead>
			<tbody>
				{#each data.projects as project (project.public_id)}
					<tr>
						<td class="admin-wrap"><a href="/projects/{project.public_id}">{project.title}</a></td>
						<td>{project.authors.map((author) => author.username).join(', ')}</td>
						<td>
							{FIELDS.filter(([key]) => project[key])
								.map(([, label]) => label)
								.join(', ') || '-'}
						</td>
						<td>{project.views}</td>
						<td><EasternTime at={shipped && project.shipped_at ? project.shipped_at : project.updated_at} /></td>
						{#if data.tab === 'reviewed'}
							<td>{project.decision === 'approved' ? `${project.tokens} tokens` : 'Sent back'}</td>
						{/if}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	{#if data.projects.length >= data.limit}<p>First {data.limit} shown.</p>{/if}
{/if}
