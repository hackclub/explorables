import type { Attachment } from 'svelte/attachments';
import ps5DullUrl from '#lib/assets/sounds/ps5-dull.mp3';

// Button sounds: real recorded clicks from Josh Comeau's Button Sounds (buttons.joshwcomeau.com, MIT; the license is
// next to the files in assets/sounds). Each file is one "sprite": 1s of silence, then a press sample every second
// (190ms long) with its release sample 200ms after it (790ms long), 4 to 8 pairs per sound. Every play picks a random
// sample and nudges the pitch a little, so repeated presses never sound canned. Instead of the npm package (and
// Howler), this is a small Web Audio player that keeps the package's behavior:
// - files load once the page has loaded (so they never slow it down), and are decoded ahead of time;
// - a press sound on pointerdown, and its release on that same pointer's next pointerup or pointercancel, listened
//   for on the whole window, so the release plays even if the pointer slid off, and a stray pointerup on the button
//   (say, the end of a text selection) plays nothing;
// plus a few things it doesn't do: only the main button, Space sounds like a press and release (as it moves the
// button), Enter clicks once, and nothing plays before the browser allows sound (it unlocks on the first tap, click
// or key; iPhones only on lifting a finger, and they stay silent with the ring switch off).
//
// Use: <button {@attach buttonSound(SOUNDS.ps5Dull)}>. Add a sound by copying its mp3 from the button-sounds repo
// (package/assets) and its sample count (package/src/core/sprite-data.ts).

export type Sound = { url: string; samples: number };
export const SOUNDS = {
	ps5Dull: { url: ps5DullUrl, samples: 7 }
} satisfies Record<string, Sound>;

const PRESS = [0, 0.19] as const; // offset into each second, and length
const RELEASE = [0.2, 0.79] as const;
type Options = { volume?: number; pitch?: number };

// Decoding needs no permission to play, so it happens up front (an offline context, no warnings); playing waits for a
// real context, made on the first tap, click or key.
const buffers = new Map<string, Promise<AudioBuffer | null>>();
let decoder: OfflineAudioContext | null = null;
function load(sound: Sound) {
	if (buffers.has(sound.url)) return;
	let resolve!: (buffer: AudioBuffer | null) => void;
	buffers.set(sound.url, new Promise((r) => (resolve = r)));
	const fetchIt = () => {
		decoder ??= new OfflineAudioContext(2, 1, 44100);
		const offline = decoder;
		fetch(sound.url)
			.then((response) => response.arrayBuffer())
			.then((data) => offline.decodeAudioData(data))
			.then(resolve, () => resolve(null)); // sound is a bonus: offline or blocked just means quiet
	};
	if (document.readyState === 'complete') setTimeout(fetchIt, 0);
	else addEventListener('load', fetchIt, { once: true });
}

let ctx: AudioContext | null = null;
let unlocking = false;
function listenForUnlock() {
	if (unlocking) return;
	unlocking = true;
	const unlock = () => {
		try {
			ctx ??= new AudioContext();
			if (ctx.state !== 'running') ctx.resume().catch(() => {});
		} catch {}
	};
	for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) {
		addEventListener(type, unlock, { capture: true, passive: true });
	}
}

function play(sound: Sound, [at, length]: readonly [number, number], { volume = 0.4, pitch = 0.05 }: Options) {
	const pending = buffers.get(sound.url);
	if (!pending || !ctx) return;
	pending.then((buffer) => {
		if (!buffer || !ctx || ctx.state !== 'running') return; // never queue sound to burst out later
		const source = ctx.createBufferSource();
		const gain = ctx.createGain();
		source.buffer = buffer;
		source.playbackRate.value = 1 + (Math.random() * 2 - 1) * pitch;
		gain.gain.value = volume;
		source.connect(gain).connect(ctx.destination);
		source.start(0, 1 + Math.floor(Math.random() * sound.samples) + at, length);
	});
}

/** A button that clicks: press on the way down, release on the way back up. */
export const buttonSound =
	(sound: Sound, options: Options = {}): Attachment<HTMLElement> =>
	(el) => {
		load(sound);
		listenForUnlock();
		const off = new AbortController();
		const { signal } = off;

		el.addEventListener(
			'pointerdown',
			(down) => {
				if (down.button !== 0) return;
				play(sound, PRESS, options);
				const up = (e: PointerEvent) => {
					if (e.pointerId !== down.pointerId) return;
					removeEventListener('pointerup', up, true);
					removeEventListener('pointercancel', up, true);
					play(sound, RELEASE, options);
				};
				addEventListener('pointerup', up, true);
				addEventListener('pointercancel', up, true);
			},
			{ signal }
		);
		let spaceDown = false;
		const spaceUp = () => {
			if (spaceDown) {
				spaceDown = false;
				play(sound, RELEASE, options);
			}
		};
		el.addEventListener(
			'keydown',
			(e) => {
				if (e.repeat) return;
				if (e.key === ' ') {
					spaceDown = true;
					play(sound, PRESS, options);
				} else if (e.key === 'Enter') {
					play(sound, PRESS, options);
					setTimeout(() => play(sound, RELEASE, options), 90);
				}
			},
			{ signal }
		);
		el.addEventListener('keyup', (e) => e.key === ' ' && spaceUp(), { signal });
		el.addEventListener('blur', spaceUp, { signal });
		return () => off.abort();
	};
