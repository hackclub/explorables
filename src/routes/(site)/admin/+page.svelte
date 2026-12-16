<script lang="ts">
	import { enhance } from '$app/forms';
	import Head from '#lib/components/Head.svelte';
	import EasternTime from '#lib/components/EasternTime.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const n = $derived(data.numbers);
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

<h2>Refs</h2>
<div class="table-scroll">
	<table class="admin-refs">
		<thead><tr><th>Ref</th><th>People</th><th>Finished welcome</th></tr></thead>
		<tbody>
			{#each data.refs as row (row.ref)}
				<tr><td>{row.ref ?? '-'}</td><td>{row.people}</td><td>{row.welcomed}</td></tr>
			{/each}
		</tbody>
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
