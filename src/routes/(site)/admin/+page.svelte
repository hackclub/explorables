<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Head title="Admin" />
<h1>Signups ({data.total})</h1>

{#if data.rows.length === 0}
	<p>None yet.</p>
{:else}
	<div class="table-scroll">
		<table>
			<thead>
				<tr><th>Date</th><th>Name</th><th>Email</th><th>Project</th><th>Stickers</th><th>Ref</th></tr>
			</thead>
			<tbody>
				{#each data.rows as row (row.id)}
					<tr>
						<td>{row.date}</td>
						<td>{row.firstName}</td>
						<td>{row.email}</td>
						<td><a href={row.projectUrl} target="_blank" rel="noopener noreferrer">{row.projectLabel}</a></td>
						<td>{row.stickers ?? '-'}</td>
						<td>{row.ref ?? '-'}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	{#if data.rows.length >= data.limit}<p>Newest {data.limit} shown.</p>{/if}
{/if}
