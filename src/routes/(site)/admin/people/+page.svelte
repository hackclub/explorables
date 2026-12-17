<script lang="ts">
	import { enhance } from '$app/forms';
	import { navigating, page } from '$app/state';
	import { tick } from 'svelte';
	import EasternTime from '#lib/components/EasternTime.svelte';
	import Head from '#lib/components/Head.svelte';
	import type { SubmitFunction } from '$app/forms';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	type Raw = (typeof data.people)[number]['raw'];
	const when = (iso: string | null) =>
		iso ? new Date(iso).toLocaleString('en-US', { timeZone: 'America/New_York' }) : null;
	// everything we stored about how they arrived, as it was stored
	const rawFields = (raw: Raw): [string, string | null][] => [
		['ref', raw.ref],
		['utm_source', raw.utm_source],
		['utm_medium', raw.utm_medium],
		['utm_campaign', raw.utm_campaign],
		['utm_content', raw.utm_content],
		['Referrer', raw.referrer],
		['Landing page', raw.landing],
		['First visit', when(raw.firstVisit)],
		[
			'Slack account made',
			raw.slackCreated && raw.slackCreatedMonthOnly
				? new Date(raw.slackCreated).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
				: when(raw.slackCreated)
		],
		['New to Hack Club', raw.newToHackClub === null ? null : raw.newToHackClub ? 'Yes' : 'No']
	];
	// posting to the page's own address keeps the search and tab once the action is done
	const action = (name: string) => `${page.url.search ? `${page.url.search}&` : '?'}/${name}`;
	const keep: SubmitFunction =
		() =>
		({ update }) =>
			update({ reset: false });
	// a box saves on its own and the list stays put, so clicking it again is the undo
	const toggle: SubmitFunction =
		({ formElement }) =>
		async ({ result, update }) => {
			if (result.type === 'success') return;
			const box = formElement.querySelector<HTMLInputElement>('input[type=checkbox]');
			if (box) box.checked = !box.checked;
			await update({ reset: false });
		};
	const submit = (event: Event) => (event.currentTarget as HTMLInputElement).form?.requestSubmit();
	// one details pop-up for the whole list, filled in with whoever was clicked
	let details: HTMLElement | undefined = $state();
	let selectedId: string | null = $state(null);
	const selected = $derived(data.people.find((person) => person.id === selectedId) ?? null);
	async function showDetails(id: string) {
		selectedId = id;
		await tick();
		details?.showPopover();
	}
	const pageLink = (n: number) => {
		const query = new URLSearchParams(page.url.search);
		if (n > 1) query.set('page', String(n));
		else query.delete('page');
		return `?${query}`;
	};
	// saving closes the pop-up, leaving the new source as text
	const closeAfter: SubmitFunction =
		({ formElement }) =>
		async ({ update }) => {
			await update({ reset: false });
			formElement.closest<HTMLElement>('[popover]')?.hidePopover();
		};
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
		<table class="admin-people" aria-busy={navigating.to ? 'true' : undefined}>
			<thead>
				<tr>
					<th>First email</th><th>Email</th><th>Name</th><th>Username</th><th>Slack ID</th><th>Stage</th>
					<th>Verification</th><th>Projects</th><th>Source</th><th>Pioneer</th><th>Test</th><th>Sessions</th>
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
							<span class="admin-source">
								{person.source}{#if person.sourceValue !== 'auto'}&nbsp;<span class="admin-muted">
										(set by hand)
									</span>{/if}
								<button
									type="button"
									class="admin-details"
									aria-label="Source details for {person.email}"
									onclick={() => showDetails(person.id)}
								>
									<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
										<circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.5" />
										<path d="M8 7v4.5M8 4.5v.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
									</svg>
								</button>
							</span>
						</td>
						<td class="admin-center">
							{#if person.welcomed}
								<form method="post" action={action('pioneer')} use:enhance={toggle}>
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
							<form method="post" action={action('test')} use:enhance={toggle}>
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
								<form class="admin-ref" method="post" action={action('logout')} use:enhance={keep}>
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
	<nav class="admin-pages" aria-label="Pages">
		{#if data.page > 1}<a href={pageLink(data.page - 1)}>Previous</a>{/if}
		<span>{data.first}-{data.first + data.people.length - 1}</span>
		{#if data.more}<a href={pageLink(data.page + 1)}>Next</a>{/if}
	</nav>
{/if}

<div class="admin-popover" id="source-details" popover bind:this={details}>
	{#if selected}
		<h3>{selected.email}</h3>
		<dl>
			<dt>Source</dt>
			<dd>
				{selected.source}{#if selected.sourceValue !== 'auto'}
					(set by hand){/if}
			</dd>
			{#if selected.sourceValue !== 'auto'}<dt>The rules say</dt>
				<dd>{selected.autoSource}</dd>{/if}
			{#each rawFields(selected.raw) as [label, value] (label)}
				<dt>{label}</dt>
				<dd class="admin-raw">{value ?? '-'}</dd>
			{/each}
		</dl>
		{#key selected.id}
			<form method="post" action={action('source')} use:enhance={closeAfter}>
				<input type="hidden" name="id" value={selected.id} />
				<label for="credit-to">Credit to</label>
				<select id="credit-to" name="source">
					<option value="auto" selected={selected.sourceValue === 'auto'}>Automatic ({selected.autoSource})</option>
					<option value="unknown" selected={selected.sourceValue === 'unknown'}>Unknown</option>
					{#each data.sourceChoices as choice (choice.value)}
						<option value={choice.value} selected={selected.sourceValue === choice.value}>{choice.label}</option>
					{/each}
				</select>
				<div class="admin-popover-actions">
					<button type="button" popovertarget="source-details" popovertargetaction="hide">Close</button>
					<button>Save</button>
				</div>
			</form>
		{/key}
	{/if}
</div>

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
	.admin-source {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}
	/* a small icon, not one of the page's lifting magenta buttons */
	.admin-details {
		display: inline-grid;
		place-items: center;
		padding: 0.15rem;
		border: 0;
		border-radius: 50%;
		background: none;
		box-shadow: none;
		color: inherit;
		translate: none;
		cursor: pointer;
	}
	.admin-details:hover {
		background: var(--light-blue);
	}
	.admin-popover {
		max-width: min(36rem, 100vw - 2rem);
		padding: 1rem 1.25rem;
		border: 2px solid var(--ink);
		border-radius: 0.75rem;
		box-shadow: 6px 6px 0 var(--navy);
		color: var(--ink);
		font-size: 0.9375rem;
	}
	/* one grid for the details and the form, so every label and value shares a column and a baseline */
	.admin-popover:popover-open {
		display: grid;
		grid-template-columns: max-content minmax(0, 1fr);
		gap: 0.4rem 1rem;
		align-items: baseline;
	}
	.admin-popover :is(dl, form) {
		display: contents;
	}
	.admin-popover h3 {
		grid-column: 1 / -1;
		margin: 0 0 0.35rem;
		font-size: 1rem;
	}
	.admin-popover :is(dt, label) {
		font-weight: 700;
	}
	.admin-popover dd {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.admin-popover :is(label, select) {
		margin-top: 0.75rem;
	}
	.admin-popover select {
		padding: 0.4rem 0.5rem;
		border: 2px solid var(--ink);
		border-radius: 0.4rem;
		background: #fff;
		color: inherit;
		font: inherit;
	}
	.admin-people[aria-busy='true'] {
		opacity: 0.5;
	}
	.admin-pages {
		display: flex;
		gap: 1rem;
		margin-top: 0.75rem;
	}
	.admin-popover-actions {
		grid-column: 1 / -1;
		display: flex;
		justify-content: flex-end;
		gap: 0.75rem;
		margin-top: 0.75rem;
	}
	/* the header's Log out look, beside the page's usual button */
	.admin-popover-actions button[type='button'] {
		background: #fff;
		box-shadow: inset 0 0 0 2px var(--navy);
		color: var(--navy);
		translate: none;
	}
	.admin-raw {
		font-family: var(--font-mono);
		font-size: 0.8125rem;
	}
	.admin-muted {
		color: rgb(0 0 0 / 60%);
	}
	:is(.admin-search, .admin-ref) button {
		cursor: pointer;
	}
</style>
