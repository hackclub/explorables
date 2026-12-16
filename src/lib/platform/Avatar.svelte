<script lang="ts">
	const COLORS = ['var(--green)', 'var(--sky-blue)', 'var(--magenta)', 'var(--blue)', 'var(--navy)'];

	let { username, slackId, size = '3rem' }: { username: string; slackId?: string | null; size?: string } = $props();

	const color = $derived(
		COLORS[[...username.toLowerCase()].reduce((sum, c) => sum + c.charCodeAt(0), 0) % COLORS.length]
	);
	let failed = $state(false);
</script>

<span class="platform-avatar" style:--size={size} style:background={color} aria-hidden="true">
	{username.slice(0, 1).toUpperCase()}
	{#if slackId && !failed}
		<img src="https://cachet.hackclub.com/users/{slackId}/r" alt="" loading="lazy" onerror={() => (failed = true)} />
	{/if}
</span>

<style>
	.platform-avatar {
		position: relative;
		overflow: hidden;
		display: inline-grid;
		flex: none;
		place-items: center;
		width: var(--size);
		height: var(--size);
		border: 2px solid var(--ink);
		border-radius: 50%;
		color: #fff;
		font-family: var(--font-heading);
		font-size: calc(var(--size) * 0.45);
		line-height: 1;
	}
	.platform-avatar img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
</style>
