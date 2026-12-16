<script lang="ts">
	import { floatingWord } from '#lib/floating-word.ts';

	// each letter's tilt (deg) and drop (em), Explore's reused for other words
	const SHAPES: Record<string, [number, number][]> = {
		'Explore!': [
			[-4.14, 0.026],
			[2.83, 0.16],
			[-4.51, 0.104],
			[1.34, 0.011],
			[0, 0.129],
			[-3.21, 0.001],
			[11.12, 0.153],
			[2.99, 0.008]
		],
		'Prizes!': [
			[-4.14, 0.026],
			[2.83, 0.161],
			[-4.51, 0.1],
			[0, 0.2],
			[-3.21, 0.022],
			[11.12, 0.203],
			[2.99, 0.004]
		],
		Resources: [
			[-4.14, 0.078],
			[2.83, 0.222],
			[3.93, 0.151],
			[-3.21, 0.189],
			[11.12, 0.282],
			[2.99, 0.099],
			[6.67, 0.166],
			[-13.18, 0],
			[2.31, 0.179]
		]
	};

	let {
		text,
		color = 'var(--blue)',
		tag = 'h1',
		id,
		width
	}: {
		text: string;
		color?: string;
		tag?: 'h1' | 'h2';
		id?: string;
		/** wraps a long title onto more lines */
		width?: string;
	} = $props();

	const words = $derived.by(() => {
		const shape = SHAPES[text] ?? SHAPES['Explore!'];
		let i = 0;
		return text.split(' ').map((word) =>
			[...word].map((char) => {
				const [tilt, drop] = shape[i++ % shape.length];
				return { char, tilt, drop };
			})
		);
	});
</script>

<svelte:element
	this={tag}
	{id}
	class="platform-page-title"
	style:--stroke={color}
	style:max-width={width}
	aria-label={text}
>
	{#each words as letters, w (w)}
		<!-- no whitespace between the letter spans -->
		<!-- prettier-ignore -->
		<span class="floating-word" aria-hidden="true" {@attach floatingWord()}>{#each letters as { char, tilt, drop }, i (i)}<span style:rotate="{tilt}deg" style:top="{drop}em">{char}</span>{/each}</span>
	{/each}
</svelte:element>
