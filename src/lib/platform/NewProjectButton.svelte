<script lang="ts">
	import { page } from '$app/state';
	import { tick } from 'svelte';
	import NewProjectForm from './NewProjectForm.svelte';

	let {
		label,
		class: className,
		icon = false,
		popover = false
	}: { label: string; class?: string; icon?: boolean; popover?: boolean } = $props();
	let button: HTMLButtonElement | undefined = $state();
	let dialog: HTMLDialogElement | undefined = $state();
	let hydrated = $state(false);
	let open = $state(false);
	let mode = $state<'modal' | 'popover' | null>(null);
	const heading = $props.id();
	const canAnchor = typeof CSS !== 'undefined' && CSS.supports('anchor-name: --new-project');
	$effect(() => {
		hydrated = true;
	});

	async function show() {
		if (!dialog) return;
		if (open) {
			dialog.close();
			return;
		}
		open = true;
		await tick();
		if (popover && canAnchor && matchMedia('(min-width: 58rem)').matches) {
			mode = 'popover';
			dialog.show();
		} else {
			mode = 'modal';
			dialog.showModal();
		}
	}

	$effect(() => {
		const current = dialog;
		const trigger = button;
		if (!current || !trigger) return;
		const outside = (event: Event) => {
			if (mode !== 'popover' || !current.open) return;
			const target = event.target as Node;
			if (current.contains(target) || trigger.contains(target)) return;
			current.close();
		};
		const escape = (event: KeyboardEvent) => {
			if (mode !== 'popover' || !current.open || event.key !== 'Escape') return;
			event.preventDefault();
			current.close();
			trigger.focus();
		};
		document.addEventListener('pointerdown', outside);
		document.addEventListener('click', outside);
		document.addEventListener('keydown', escape);
		return () => {
			document.removeEventListener('pointerdown', outside);
			document.removeEventListener('click', outside);
			document.removeEventListener('keydown', escape);
		};
	});
</script>

{#snippet caption()}
	{#if icon}<span aria-hidden="true">+</span><span class="visually-hidden">{label}</span>{:else}{label}{/if}
{/snippet}

{#if hydrated && page.data.me}
	<button
		bind:this={button}
		type="button"
		class={[className ?? 'platform-inline-create-link', { 'new-project-anchor': popover }]}
		aria-haspopup="dialog"
		aria-expanded={open}
		title={icon ? label : undefined}
		onclick={show}
	>
		{@render caption()}
	</button>
{:else}
	<a class={className} href="/projects/new" title={icon ? label : undefined}>{@render caption()}</a>
{/if}

<dialog
	bind:this={dialog}
	class={['new-project-dialog', { 'new-project-dialog--popover': mode === 'popover' }]}
	aria-labelledby={heading}
	closedby="any"
	onclose={() => {
		open = false;
		mode = null;
	}}
>
	{#if open}
		<h2 id={heading}>New explorable</h2>
		<NewProjectForm
			cancel={() => {
				dialog?.close();
				button?.focus();
			}}
		/>
	{/if}
</dialog>

<style>
	.platform-inline-create-link {
		display: inline;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		text-decoration: underline;
		cursor: pointer;
	}
	.new-project-anchor {
		anchor-name: --new-project;
	}
	.new-project-dialog {
		box-sizing: border-box;
		width: min(24rem, 100% - 2.5rem);
		max-width: none;
		padding: 1.5rem 1.75rem 1.75rem;
		border: 2px solid var(--ink);
		border-radius: 1rem;
		background: #fff;
		color: var(--ink);
		box-shadow: 8px 8px 0 var(--navy);
		font: 1rem/1.5 var(--font-body);
		text-align: left;
	}
	.new-project-dialog::backdrop {
		background: rgb(20 32 68 / 35%);
	}
	h2 {
		margin: 0 0 1rem;
		font: 400 2rem/1.1 var(--font-heading);
	}
	@media (width >= 58rem) {
		.new-project-dialog--popover {
			position: fixed;
			inset: auto;
			top: anchor(--new-project bottom);
			right: anchor(--new-project right);
			width: min(21rem, 100vw - 2rem);
			margin: 0.65rem 0 0;
			padding: 1.15rem 1.35rem 1.35rem;
			box-shadow: 6px 6px 0 var(--navy);
			z-index: 30;
		}
		/* the tail points back at the plus */
		.new-project-dialog--popover::before {
			content: '';
			position: absolute;
			top: -0.55rem;
			right: 1.3rem;
			width: 0.9rem;
			height: 0.9rem;
			border-top: 2px solid var(--ink);
			border-left: 2px solid var(--ink);
			background: #fff;
			rotate: 45deg;
		}
		.new-project-dialog--popover h2 {
			margin-bottom: 0.75rem;
			font-size: 1.5rem;
		}
	}
	.new-project-dialog--popover[open] {
		animation: new-project-pop 140ms ease-out;
	}
	@keyframes new-project-pop {
		from {
			opacity: 0;
			translate: 0 -0.3rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.new-project-dialog--popover[open] {
			animation: none;
		}
	}
</style>
