<script lang="ts">
	// The monstera leaves at the green section's sides, as drawn: stems (lines) and leaf pictures, each placed by its
	// transform from the design, in an inline SVG in the design's frame coordinates (so the pictures can load: an SVG
	// file used as an image can't). Decorative. `side` picks the group; the section places the box at its edge.
	import leaf1 from '#lib/assets/images/below/leaf-1.webp';
	import leaf2 from '#lib/assets/images/below/leaf-2.webp';
	import leaf3 from '#lib/assets/images/below/leaf-3.webp';
	import leaf4 from '#lib/assets/images/below/leaf-4.webp';
	import leaf5 from '#lib/assets/images/below/leaf-5.webp';

	type Stem = { d: string; color: string; fade?: [number, number, number, number] };
	type Leaf = { src: string; w: number; h: number; matrix: number[] };
	const GROUPS: Record<'left' | 'right', { box: [number, number, number, number]; stems: Stem[]; leaves: Leaf[] }> = {
		left: {
			box: [-75, 1785, 437, 590],
			stems: [
				{ d: 'M 82 2032.5 C 92 2156.5 29.5 2227.5 -20.5 2365', color: '#517843' },
				{ d: 'M 137.5 2104.5 C 147.5 2228.5 30.5 2194 -19.5 2331.5', color: '#517843' },
				{ d: 'M 40.4 2086.3 C 110.5 2189.1 40.6 2263.2 -17 2370', color: '#517843', fade: [37, 2094.5, 75.1, 2250.1] }
			],
			leaves: [
				{ src: leaf1, w: 303, h: 305, matrix: [1, 0, 0, 1, 8.01, 1785] },
				{ src: leaf3, w: 196, h: 218, matrix: [1, 0, 0, 1, -68.99, 2053] },
				{ src: leaf4, w: 299, h: 270, matrix: [1, 0, 0, 1, 62.01, 2021] }
			]
		},
		right: {
			box: [1543, 1405, 435, 705],
			stems: [
				{
					d: 'M 1875.2 1583.4 C 1896.5 1701.5 1854.8 1816.8 1936.5 1906.5',
					color: '#517843',
					fade: [1880.5, 1590.6, 1881.1, 1750.8]
				},
				{
					d: 'M 1828.7 1613 C 1794 1767 1849.8 1898.3 1931.5 1988',
					color: '#517843',
					fade: [1834, 1620.2, 1834.6, 1780.4]
				},
				{
					d: 'M 1870.2 1730 C 1835.5 1884 1891.3 2015.3 1973 2105',
					color: '#517843',
					fade: [1875.4, 1737.2, 1876.1, 1897.4]
				}
			],
			leaves: [
				{ src: leaf2, w: 171, h: 246, matrix: [-0.8464, -0.5326, -0.5326, 0.8464, 1972.38, 1727.44] },
				{ src: leaf5, w: 201, h: 158, matrix: [0.9489, 0.3155, -0.3155, 0.9489, 1778.85, 1407] },
				{ src: leaf4, w: 299, h: 270, matrix: [-0.9263, -0.3768, -0.3768, 0.9263, 1921.7, 1572.66] }
			]
		}
	};

	let { side, class: className }: { side: 'left' | 'right'; class?: string } = $props();
	const group = $derived(GROUPS[side]);
</script>

<svg
	class={className}
	viewBox={group.box.join(' ')}
	width={group.box[2]}
	height={group.box[3]}
	aria-hidden="true"
	focusable="false"
	style:--width={group.box[2]}
>
	<defs>
		{#each group.stems as stem, i (i)}
			{#if stem.fade}
				<linearGradient
					id="leaves-{side}-{i}"
					gradientUnits="userSpaceOnUse"
					x1={stem.fade[0]}
					y1={stem.fade[1]}
					x2={stem.fade[2]}
					y2={stem.fade[3]}
				>
					<stop stop-color="#4e5a43" />
					<stop offset="1" stop-color="#517843" />
				</linearGradient>
			{/if}
		{/each}
	</defs>
	{#each group.stems as stem, i (i)}
		<path d={stem.d} fill="none" stroke={stem.fade ? `url(#leaves-${side}-${i})` : stem.color} stroke-width="8" />
	{/each}
	{#each group.leaves as leaf, i (i)}
		<image
			href={leaf.src}
			width={leaf.w}
			height={leaf.h}
			preserveAspectRatio="xMidYMid slice"
			transform="matrix({leaf.matrix.join(' ')})"
		/>
	{/each}
</svg>
