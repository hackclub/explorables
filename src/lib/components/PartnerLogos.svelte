<script lang="ts">
	import '#lib/styles/partner-logos.css';
	import codeAi from '#lib/assets/images/landing/codeai.svg';
	import codeAiWhite from '#lib/assets/images/landing/codeai-white.svg';
	import hourOfAi from '#lib/assets/images/landing/hour-of-ai.png';
	import hourOfAiWhite from '#lib/assets/images/landing/hour-of-ai-white.png';
	import openAi from '#lib/assets/images/landing/openai.svg';
	import type { Picture } from '@sveltejs/enhanced-img';

	let {
		inverted,
		lazy,
		print
	}: {
		inverted?: boolean;
		lazy?: boolean;
		/** shows the full-size files (printing at 1x would pick small srcset candidates) */
		print?: boolean;
	} = $props();

	const HOUR_OF_AI = import.meta.glob<Picture>('/src/lib/assets/images/landing/hour-of-ai{,-white}.png', {
		eager: true,
		import: 'default',
		query: { enhanced: true, w: '96;160;240;360;480;720;960', format: 'avif;webp' }
	});

	const PARTNERS = [
		{
			id: 'hour-of-ai',
			name: 'Hour of AI',
			href: 'https://hourofai.org',
			src: hourOfAi,
			white: hourOfAiWhite,
			w: 2079,
			h: 364
		},
		{ id: 'codeai', name: 'CodeAI', href: 'https://code.org', src: codeAi, white: codeAiWhite, w: 591, h: 100 },
		// no white file: partner-logos.css inverts it
		{ id: 'openai', name: 'OpenAI', href: 'https://openai.com', src: openAi, white: openAi, w: 848, h: 228 }
	];
</script>

<ul class="partner-logos" class:partner-logos--inverted={inverted}>
	{#each PARTNERS as partner (partner.id)}
		<li class="partner-logo partner-logo--{partner.id}">
			<a href={partner.href} target="_blank" rel="noopener">
				{#if partner.id === 'hour-of-ai' && !print}
					<!-- sizes of its widest placement, Who's Hack Club (so every placement shares one download) -->
					<enhanced:img
						src={HOUR_OF_AI[`/src/lib/assets/images/landing/hour-of-ai${inverted ? '-white' : ''}.png`]}
						sizes="(min-width: 1120px) calc(398 * min(1px, 100vw / 1920)), calc(234.89 * min(0.75px, (100vw - 2.5rem) / 727))"
						alt={partner.name}
						loading={lazy ? 'lazy' : undefined}
					/>
				{:else}
					<img
						src={inverted ? partner.white : partner.src}
						alt={partner.name}
						width={partner.w}
						height={partner.h}
						loading={lazy ? 'lazy' : undefined}
					/>
				{/if}
			</a>
		</li>
	{/each}
</ul>
