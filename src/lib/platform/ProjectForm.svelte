<script lang="ts">
	import { MAX_TAGS, PROJECT_MAX, type ProjectErrors, type ProjectInput } from '#lib/project-form.ts';
	import TagPicker from './TagPicker.svelte';
	import { shrinkThumbnail } from './thumbnail.ts';

	let {
		values,
		errors = {},
		thumbnailUrl,
		shipped,
		suggestions,
		brief = false
	}: {
		values: ProjectInput;
		errors?: ProjectErrors;
		thumbnailUrl: string | null;
		shipped: boolean;
		suggestions: string[];
		/** just what's needed to start a project, for new ones */
		brief?: boolean;
	} = $props();

	let preview: string | null = $state(null);
	const shown = $derived(preview ?? thumbnailUrl);
	const messages = $derived([...new Set(Object.values(errors).filter(Boolean))]);
	const describe = (field: keyof ProjectErrors, hint = false) =>
		errors[field] ? `${field}_error` : hint ? `${field}_hint` : undefined;
</script>

<form method="post" enctype="multipart/form-data">
	{#if messages.length}
		<div class="form-errors" role="alert">
			<p>Fix {messages.length === 1 ? 'this' : 'these'}:</p>
			<ul>
				{#each Object.entries(errors) as [field, message] (field)}<li><a href="#{field}">{message}</a></li>{/each}
			</ul>
		</div>
	{/if}

	<div class="field">
		<label for="title">Title</label>
		<input
			id="title"
			name="title"
			type="text"
			value={values.title}
			maxlength={PROJECT_MAX.title}
			required
			aria-invalid={errors.title ? 'true' : undefined}
			aria-describedby={describe('title')}
		/>
		{#if errors.title}<span class="field-error" id="title_error">{errors.title}</span>{/if}
	</div>

	<div class="field">
		<label for="description">What's it about?</label>
		<textarea
			id="description"
			name="description"
			maxlength={PROJECT_MAX.description}
			aria-invalid={errors.description ? 'true' : undefined}
			aria-describedby={describe('description')}>{values.description}</textarea
		>
		{#if errors.description}<span class="field-error" id="description_error">{errors.description}</span>{/if}
	</div>

	<div class="field">
		<label for="tags">Tags</label>
		<TagPicker value={values.tags} {suggestions} invalid={Boolean(errors.tags)} describedby={describe('tags')} />
		{#if errors.tags}<span class="field-error" id="tags_error">{errors.tags}</span>{/if}
	</div>

	{#if !brief}
		<div class="field">
			<label for="play_url">Link to your explorable</label>
			<input
				id="play_url"
				name="play_url"
				type="url"
				value={values.play_url}
				maxlength={PROJECT_MAX.play_url}
				placeholder="https://you.github.io/project"
				aria-invalid={errors.play_url ? 'true' : undefined}
				aria-describedby={describe('play_url')}
			/>
			{#if errors.play_url}<span class="field-error" id="play_url_error">{errors.play_url}</span>{/if}
		</div>

		<div class="field">
			<label for="source_url">Link to your source code</label>
			<input
				id="source_url"
				name="source_url"
				type="url"
				value={values.source_url}
				maxlength={PROJECT_MAX.source_url}
				placeholder="https://github.com/you/project"
				aria-invalid={errors.source_url ? 'true' : undefined}
				aria-describedby={describe('source_url')}
			/>
			{#if errors.source_url}<span class="field-error" id="source_url_error">{errors.source_url}</span>{/if}
		</div>

		<div class="field">
			<label for="thumbnail">Thumbnail</label>
			{#if shown}<img class="thumb-preview card-thumb" src={shown} alt="Your thumbnail" width="600" height="400" />{/if}
			<input
				id="thumbnail"
				name="thumbnail"
				type="file"
				accept="image/png,image/jpeg,image/webp,image/gif"
				aria-invalid={errors.thumbnail ? 'true' : undefined}
				aria-describedby={describe('thumbnail')}
				{@attach shrinkThumbnail((url) => (preview = url))}
			/>
			{#if errors.thumbnail}<span class="field-error" id="thumbnail_error">{errors.thumbnail}</span>{/if}
		</div>
	{/if}

	<div class="actions">
		{#if brief}
			<button class="button" name="intent" value="save">Create project</button>
		{:else if shipped}
			<button class="button" name="intent" value="save">Save changes</button>
		{:else}
			<!-- first, so pressing enter saves instead of shipping -->
			<button class="button button--quiet" name="intent" value="save">Save draft</button>
			<button class="button" name="intent" value="ship">Ship it!</button>
		{/if}
	</div>
</form>
