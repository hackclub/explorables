<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import { GUITAR_SOUNDS, type GuitarSoundName, playGuitar, preload, setGuitarVolume } from '#lib/guitar-sound.ts';

	// A test page for picking the guitar string explorable's sound: each choice playing the same things, side by side.
	let volume = $state(0.8);
	$effect(() => setGuitarVolume(volume));
	const names = Object.keys(GUITAR_SOUNDS) as GuitarSoundName[];
	$effect(() => {
		for (const name of names) preload(name);
	});

	// Standard tuning, low to high (Hz), and what to play: notes are [string, fret, delay in ms].
	const OPEN = [82.41, 110, 146.83, 196, 246.94, 329.63];
	const hz = (string: number, fret: number) => OPEN[string] * 2 ** (fret / 12);
	const TESTS: { label: string; notes: [number, number, number][] }[] = [
		{ label: 'Strum the open strings', notes: OPEN.map((_, s) => [s, 0, s * 35]) },
		{ label: 'E minor chord', notes: [0, 2, 2, 0, 0, 0].map((fret, s) => [s, fret, s * 35]) },
		{ label: 'Low E: frets 0 to 12', notes: Array.from({ length: 13 }, (_, f) => [0, f, f * 260]) },
		{ label: 'High E: frets 0 to 12', notes: Array.from({ length: 13 }, (_, f) => [5, f, f * 260]) },
		{
			label: 'Low E, then high E, held',
			notes: [
				[0, 0, 0],
				[5, 0, 1200]
			]
		}
	];
	function run(name: GuitarSoundName, notes: [number, number, number][]) {
		for (const [string, fret, delay] of notes)
			setTimeout(() => playGuitar(name, hz(string, fret), `${name}-${string}`), delay);
	}
</script>

<Head title="Guitar sounds" />
<h1>Guitar sounds</h1>
<p>
	The same notes in each of the guitar string explorable's possible sounds. The recorded ones load once, the first time
	this page opens.
</p>
<p>
	<label for="sounds_volume">Volume</label>
	<input id="sounds_volume" type="range" min="0" max="1" step="0.05" bind:value={volume} />
	<output for="sounds_volume">{volume.toFixed(2)}</output>
</p>

{#each names as name (name)}
	{@const sound = GUITAR_SOUNDS[name]}
	<section>
		<h2>{sound.name}</h2>
		{#if 'credit' in sound}<p><small>{sound.credit}</small></p>{/if}
		<p>
			{#each TESTS as test (test.label)}
				<button type="button" onclick={() => run(name, test.notes)}>{test.label}</button>{' '}
			{/each}
		</p>
	</section>
{/each}
