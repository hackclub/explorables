<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import FormPage from '#lib/platform/FormPage.svelte';
	import ProjectForm from '#lib/platform/ProjectForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<Head title="Edit {data.project.title}" />
<FormPage labelledby="edit-heading">
	<h1 id="edit-heading">Edit {data.project.title}</h1>
	<p><a href="/projects/{data.project.publicId}">&larr; Back to your explorable</a></p>
	<ProjectForm
		values={form?.values ?? data.values}
		errors={form?.errors}
		thumbnailUrl={data.project.thumbnailUrl}
		shipped={data.project.shipped}
		suggestions={data.suggestions}
	/>
</FormPage>
