<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import EasternTime from '#lib/components/EasternTime.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Head title="Teachers" />
<h1>Workshop signups ({data.total})</h1>

{#if data.teachers.length === 0}
	<p>None yet.</p>
{:else}
	<div class="table-scroll">
		<table class="workshop-signups">
			<thead>
				<tr><th>Signed up</th><th>Name</th><th>Email</th><th>School</th><th>Role</th><th>Ref</th></tr>
			</thead>
			<tbody>
				{#each data.teachers as teacher (teacher.id)}
					<tr>
						<td><EasternTime at={teacher.at} /></td>
						<td>{teacher.name}</td>
						<td>{teacher.email}</td>
						<td>{teacher.school}</td>
						<td>{teacher.role}</td>
						<td>{teacher.ref ?? '-'}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	{#if data.teachers.length >= data.limit}<p>Newest {data.limit} shown.</p>{/if}
{/if}
