<script lang="ts">
	import '#lib/platform/platform.css';
	import LandingFooter from '#lib/below/LandingFooter.svelte';
	import Dashes from '#lib/platform/Dashes.svelte';
	import { GUITAR_TOGGLE, pressSounds, SOUNDS, type Toggle } from '#lib/sounds.ts';
	import type { LayoutProps } from './$types';

	const PRESS_SOUNDS: Record<string, (typeof SOUNDS)[keyof typeof SOUNDS] | Toggle> = {
		'.inline-edit-cancel': { ...GUITAR_TOGGLE, isOn: () => true },
		'.platform-button, input[type="file"]': SOUNDS.ps5Dull,
		'a[href], .platform-chip, .platform-row-arrow, .platform-new, .platform-inline-create-link, .platform-text-button, .welcome-alternative':
			SOUNDS.mxMaster3,
		summary: { ...GUITAR_TOGGLE, isOn: (el) => Boolean(el.closest('details')?.open) },
		'[aria-pressed]:not(.c-wysiwyg_container *)': {
			...GUITAR_TOGGLE,
			isOn: (el) => el.getAttribute('aria-pressed') === 'true'
		}
	};

	let { children }: LayoutProps = $props();
</script>

<div class="platform" {@attach pressSounds(PRESS_SOUNDS)}>
	<main>
		{@render children()}
	</main>
	<div class="footer-rule"><Dashes /></div>
	<div class="below">
		<LandingFooter about />
	</div>
</div>

<style>
	.footer-rule {
		padding-bottom: var(--dash-gap);
	}
	:global(.platform:has(.flush-footer, main > .platform-sky:last-child)) .footer-rule {
		display: none;
	}
</style>
