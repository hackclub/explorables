<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import FormPage from '#lib/platform/FormPage.svelte';
	import ProjectForm from '#lib/platform/ProjectForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const EMPTY = { title: '', description: '', play_url: '', source_url: '', tags: '' };
</script>

<Head title="New explorable" />
<FormPage labelledby="new-heading">
	<h1 id="new-heading">Share your explorable</h1>
	<ProjectForm
		values={form?.values ?? EMPTY}
		errors={form?.errors}
		thumbnailUrl={null}
		shipped={false}
		suggestions={data.suggestions}
		brief
	/>
</FormPage>
