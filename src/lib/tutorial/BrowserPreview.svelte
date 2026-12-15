<script lang="ts">
	import { PREVIEWS, type PreviewName } from './pizza.ts';

	let { page, caption, height = '16rem' }: { page: PreviewName; caption: string; height?: string } = $props();

	const title = $derived(PREVIEWS[page].match(/<title>(.*)<\/title>/)?.[1] ?? 'index.html');
</script>

<figure class="preview">
	<div class="preview-window">
		<div class="preview-bar" aria-hidden="true">
			<span class="preview-dots"><i></i><i></i><i></i></span>
			<span class="preview-tab">{title}</span>
		</div>
		<!-- the reader's page, live: scripts run, but sandboxed away from this site, and served with its own
		     CSP, since a srcdoc page would have to follow this one's (which doesn't let its inline script run) -->
		<iframe src="/tutorial/preview/{page}" sandbox="allow-scripts" title="Preview: {caption}" style:height></iframe>
	</div>
	<figcaption>{caption}</figcaption>
</figure>

<style>
	.preview {
		display: grid;
		justify-items: center;
		gap: 1.25rem;
		margin: 0;
	}
	.preview-window {
		overflow: hidden;
		width: min(33rem, 100%);
		border: 3px solid var(--navy);
		border-radius: var(--radius);
		background: #fff;
		box-shadow: 6px 6px 0 var(--navy);
	}
	.preview-bar {
		display: flex;
		align-items: center;
		gap: 1rem;
		height: 2.5rem;
		padding: 0 0.9rem;
		background: #e8edf3;
	}
	.preview-dots {
		display: flex;
		gap: 0.4rem;
	}
	.preview-dots i {
		width: 0.75rem;
		height: 0.75rem;
		border-radius: 50%;
		background: var(--magenta);
	}
	.preview-dots i:nth-child(2) {
		background: #f5b83d;
	}
	.preview-dots i:nth-child(3) {
		background: var(--green);
	}
	.preview-tab {
		overflow: hidden;
		padding: 0.3rem 0.9rem;
		border-radius: 999px;
		background: #fff;
		color: rgb(0 0 0 / 55%);
		font-size: 0.875rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	iframe {
		display: block;
		width: 100%;
		border: 0;
	}
	figcaption {
		color: rgb(0 0 0 / 65%);
		font-size: 1.125rem;
		font-style: italic;
		text-align: center;
	}
</style>
