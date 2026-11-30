<script lang="ts">
	import '#lib/styles/partner-logos.css';
	import codeAi from '#lib/assets/images/landing/codeai.svg';
	import codeAiWhite from '#lib/assets/images/landing/codeai-white.svg';
	import hourOfAi from '#lib/assets/images/landing/hour-of-ai.png';
	import hourOfAiWhite from '#lib/assets/images/landing/hour-of-ai-white.png';
	import openAi from '#lib/assets/images/landing/openai.svg';

	let { inverted }: { inverted?: boolean } = $props();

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
				<img src={inverted ? partner.white : partner.src} alt={partner.name} width={partner.w} height={partner.h} />
			</a>
		</li>
	{/each}
</ul>
