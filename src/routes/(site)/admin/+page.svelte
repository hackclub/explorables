<script lang="ts">
	import { onMount } from 'svelte';
	import Head from '#lib/components/Head.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// When each signed up, in the viewer's own time zone once the page is running here (the server only knows UTC).
	let local = $state(false);
	onMount(() => (local = true));
	const when = (at: string) =>
		local
			? new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
			: `${at.slice(0, 16).replace('T', ' ')} UTC`;
</script>

<Head title="Admin" />
<h1>Signups ({data.total})</h1>

{#if data.rows.length === 0}
	<p>None yet.</p>
{:else}
	<div class="table-scroll">
		<table>
			<thead>
				<tr><th>Signed up</th><th>Email</th><th>Project</th><th>Stickers</th><th>Ref</th></tr>
			</thead>
			<tbody>
				{#each data.rows as row (row.id)}
					<tr>
						<td><time datetime={row.at}>{when(row.at)}</time></td>
						<td>{row.email}</td>
						<td>
							{#if row.project}
								<a href={row.project.url} target="_blank" rel="noopener noreferrer">{row.project.label}</a>
							{:else}-{/if}
						</td>
						<td>{row.stickers ?? '-'}</td>
						<td>{row.ref ?? '-'}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	{#if data.rows.length >= data.limit}<p>Newest {data.limit} shown.</p>{/if}
{/if}
