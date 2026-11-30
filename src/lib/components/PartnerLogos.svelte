<script lang="ts">
	// The partners' logos in a row, each linking to its site: Hour of AI, CodeAI and OpenAI, at their set sizes against
	// each other, on one baseline. Styled by styles/partner-logos.css; the parent sizes the row with --partner-unit (one
	// design pixel of the header's row). `inverted` is for color: white logos (CodeAI's letters cut out, showing the color).
	import '#lib/styles/partner-logos.css';
	import codeAi from '#lib/assets/images/landing/codeai.svg';
	import codeAiWhite from '#lib/assets/images/landing/codeai-white.svg';
	import hourOfAi from '#lib/assets/images/landing/hour-of-ai.png';
	import hourOfAiWhite from '#lib/assets/images/landing/hour-of-ai-white.png';
	import openAi from '#lib/assets/images/landing/openai.svg';

	let { inverted = false }: { inverted?: boolean } = $props();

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
		// (OpenAI has no white file: partner-logos.css turns it white.)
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
