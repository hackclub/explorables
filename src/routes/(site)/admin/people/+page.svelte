<script lang="ts">
	import { enhance } from '$app/forms';
	import EasternTime from '#lib/components/EasternTime.svelte';
	import Head from '#lib/components/Head.svelte';
	import type { SubmitFunction } from '$app/forms';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const keep: SubmitFunction =
		() =>
		({ update }) =>
			update({ reset: false });
	const submit = (event: Event) => (event.currentTarget as HTMLInputElement).form?.requestSubmit();
</script>

<Head title="People" />
<h1>People</h1>
<form class="admin-search" method="get">
	<input type="hidden" name="show" value={data.filter} />
	<input name="q" type="search" value={data.query} placeholder="Email, name, username, Slack ID" aria-label="Search" />
	<button>Search</button>
</form>
<nav class="admin-tabs" aria-label="People">
	{#each data.filters as filter (filter.key)}
		<a
			href="?show={filter.key}{data.query ? `&q=${encodeURIComponent(data.query)}` : ''}"
			aria-current={data.filter === filter.key ? 'page' : undefined}
		>
			{filter.label}
		</a>
	{/each}
</nav>

{#if data.people.length === 0}
	<p>None.</p>
{:else}
	<div class="table-scroll">
		<table class="admin-people">
			<thead>
				<tr>
					<th>First email</th><th>Email</th><th>Name</th><th>Username</th><th>Slack ID</th><th>Stage</th>
					<th>Verification</th><th>Projects</th><th>Ref</th><th>Pioneer</th><th>Test</th><th>Sessions</th>
				</tr>
			</thead>
			<tbody>
				{#each data.people as person (person.id)}
					<tr>
						<td><EasternTime at={person.at} /></td>
						<td>{person.email ?? '-'}</td>
						<td>{person.name || '-'}</td>
						<td>
							{#if person.username}<a href="/users/{person.username}">{person.username}</a>{:else}-{/if}
						</td>
						<td>{person.slackId ?? '-'}</td>
						<td>{person.status}</td>
						<td>{person.verification ?? '-'}</td>
						<td>{person.projects}</td>
						<td>
							<form class="admin-ref" method="post" action="?/ref" use:enhance={keep}>
								<input type="hidden" name="id" value={person.id} />
								<button class="visually-hidden" tabindex="-1">Save</button>
								<input
									name="ref"
									value={person.ref ?? ''}
									title={person.refOverride === null
										? undefined
										: `Set by hand; came with ${person.naturalRef ?? 'none'}`}
									aria-label="Ref for {person.email}"
									onchange={submit}
								/>
							</form>
						</td>
						<td class="admin-center">
							{#if person.welcomed}
								<form method="post" action="?/pioneer" use:enhance={keep}>
									<input type="hidden" name="id" value={person.id} />
									<input
										type="checkbox"
										name="on"
										checked={person.pioneer}
										aria-label="{person.username} is a pioneer"
										onchange={submit}
									/>
									<noscript><button>Save</button></noscript>
								</form>
							{:else}-{/if}
						</td>
						<td class="admin-center">
							<form method="post" action="?/test" use:enhance={keep}>
								<input type="hidden" name="id" value={person.id} />
								<input
									type="checkbox"
									name="on"
									checked={person.test}
									aria-label="{person.email} is a test"
									onchange={submit}
								/>
								<noscript><button>Save</button></noscript>
							</form>
						</td>
						<td>
							{#if person.loggedIn}
								<form class="admin-ref" method="post" action="?/logout" use:enhance={keep}>
									<input type="hidden" name="id" value={person.id} />
									<button>Log out</button>
								</form>
							{:else}-{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	{#if data.people.length >= data.limit}<p>Newest {data.limit} shown.</p>{/if}
{/if}

<style>
	.admin-search {
		display: flex;
		gap: 0.5rem;
		margin-bottom: 0.75rem;
	}
	.admin-search input {
		width: min(22rem, 100%);
	}
	.admin-search :is(input, button),
	.admin-ref :is(input, button) {
		padding: 0.15rem 0.4rem;
		border: 1px solid #8aa3bd;
		border-radius: 0.3rem;
		background: #fff;
		color: inherit;
		font-size: 0.875rem;
		line-height: 1.25;
		font-weight: 400;
		box-shadow: none;
		translate: none;
		transition: none;
	}
	.admin-ref {
		display: flex;
		align-items: center;
		gap: 0.25rem;
	}
	.admin-ref input {
		width: 8rem;
	}
	:is(.admin-search, .admin-ref) button {
		cursor: pointer;
	}
</style>
