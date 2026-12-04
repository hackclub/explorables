<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import FormPage from '#lib/platform/FormPage.svelte';
	import NewProjectForm from '#lib/platform/NewProjectForm.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<Head title="New explorable" />
<FormPage labelledby="new-heading">
	<h1 id="new-heading">New explorable</h1>
	<NewProjectForm title={form?.title} problem={form?.problem} />
</FormPage>
