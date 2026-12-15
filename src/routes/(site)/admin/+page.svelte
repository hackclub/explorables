<script lang="ts">
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import Head from '#lib/components/Head.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// UTC on the server, then the viewer's time zone once hydrated
	let local = $state(false);
	onMount(() => (local = true));
	const when = (at: string) =>
		local
			? new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
			: `${at.slice(0, 16).replace('T', ' ')} UTC`;
</script>

<Head title="Admin" />
{#if data.airtable !== undefined}
	<form method="post" action="?/sync" use:enhance>
		<p>
			Airtable:
			{#if !data.airtable}not synced yet
			{:else if data.airtable.problem}failed <time datetime={data.airtable.at}>{when(data.airtable.at)}</time>: {data
					.airtable.problem}
			{:else if data.airtable.result}
				{@const { people, teachers, missingEmail } = data.airtable.result}
				{data.airtable.dryRun ? 'dry run' : 'synced'} <time datetime={data.airtable.at}>{when(data.airtable.at)}</time>.
				People +{people.created} ~{people.updated}
				-{people.deleted}, teachers +{teachers.created} ~{teachers.updated} -{teachers.deleted}.
				{#if missingEmail.length}No email: {missingEmail.join(', ')}.{/if}
			{/if}
		</p>
		<button class="button button--small">Sync now</button>
		<button class="button button--small" name="dry" value="1">Dry run</button>
	</form>
{/if}
<h1>Signups ({data.total})</h1>

{#if data.rows.length === 0}
	<p>None yet.</p>
{:else}
	<div class="table-scroll">
		<table>
			<thead>
				<tr>
					<th>Signed up</th><th>Email</th><th>Project</th><th>Stickers</th><th>Ref</th><th>Excluded from stats</th>
				</tr>
			</thead>
			<tbody>
				{#each data.rows as row (row.id)}
					<tr>
						<td><time datetime={row.at}>{when(row.at)}</time></td>
						<td>{row.email}</td>
						<td>
							{#if row.project}
								<a href={row.project.url} target="_blank" rel="noopener">{row.project.label}</a>
							{:else}-{/if}
						</td>
						<td>{row.stickers ?? '-'}</td>
						<td>{row.ref ?? '-'}</td>
						<td>
							<form
								method="post"
								action="?/exclude"
								use:enhance={() =>
									({ update }) =>
										update({ reset: false })}
							>
								<input type="hidden" name="id" value={row.id} />
								<input
									type="checkbox"
									name="excluded"
									checked={row.excluded}
									aria-label="Exclude {row.email} from stats"
									onchange={(event) => event.currentTarget.form?.requestSubmit()}
								/>
							</form>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	{#if data.rows.length >= data.limit}<p>Newest {data.limit} shown.</p>{/if}
{/if}

<h2>Workshop signups ({data.teacherTotal})</h2>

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
						<td><time datetime={teacher.at}>{when(teacher.at)}</time></td>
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
