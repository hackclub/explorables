<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import Avatar from '#lib/platform/Avatar.svelte';
	import FormPage from '#lib/platform/FormPage.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const names = $derived(data.project.members.map((member) => member.username));
	const list = $derived(names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);
</script>

<Head title="Join {data.project.title}" />
<FormPage labelledby="join-heading">
	<h1 id="join-heading">Join the team?</h1>
	<ul class="join-members">
		{#each data.project.members as member (member.id)}
			<li><Avatar username={member.username} slackId={member.slackId} size="3rem" /></li>
		{/each}
	</ul>
	<p class="join-lead"><strong>{data.project.title}</strong> by {list}</p>
	{#if data.problem}
		<p class="join-problem" role="status">{data.problem}</p>
	{:else}
		<form method="post">
			<div class="platform-actions"><button class="platform-button">Join the team</button></div>
		</form>
	{/if}
</FormPage>

<style>
	.join-members {
		display: flex;
		gap: 0.25rem;
		margin: 0 0 1rem;
		padding: 0;
		list-style: none;
	}
	.join-lead {
		font-size: 1.25rem;
	}
	.join-problem {
		color: var(--magenta);
		font-weight: 700;
	}
</style>
