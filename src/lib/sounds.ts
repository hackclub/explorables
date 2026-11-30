import type { Attachment } from 'svelte/attachments';
import asusKbdHardUrl from '#lib/assets/sounds/asus-kbd-hard.mp3';
import asusKbdMediumUrl from '#lib/assets/sounds/asus-kbd-medium.mp3';
import asusKbdSoftUrl from '#lib/assets/sounds/asus-kbd-soft.mp3';
import asusKbdSpaceUrl from '#lib/assets/sounds/asus-kbd-space.mp3';
import haloHardUrl from '#lib/assets/sounds/halo-hard.mp3';
import haloShiftUrl from '#lib/assets/sounds/halo-shift.mp3';
import haloSoftUrl from '#lib/assets/sounds/halo-soft.mp3';
import haloSpaceUrl from '#lib/assets/sounds/halo-space.mp3';
import hi75HardUrl from '#lib/assets/sounds/hi75-hard.mp3';
import hi75MediumUrl from '#lib/assets/sounds/hi75-medium.mp3';
import hi75SoftUrl from '#lib/assets/sounds/hi75-soft.mp3';
import hi75SpaceUrl from '#lib/assets/sounds/hi75-space.mp3';
import mxMaster3Url from '#lib/assets/sounds/mx-master-3.mp3';
import ps5DullUrl from '#lib/assets/sounds/ps5-dull.mp3';
import uhkMediumUrl from '#lib/assets/sounds/uhk-medium.mp3';
import uhkSoftUrl from '#lib/assets/sounds/uhk-soft.mp3';
import uhkSpaceUrl from '#lib/assets/sounds/uhk-space.mp3';

// Button and typing sounds: real recorded clicks from Josh Comeau's Button Sounds (buttons.joshwcomeau.com, MIT; the
// license is next to the files in assets/sounds). Each file is one "sprite": 1s of silence, then a press sample every
// second (190ms long) with its release sample 200ms after it (790ms long), 4 to 8 pairs per sound. Every play nudges
// the pitch a little, so repeats never sound canned. Instead of the npm package (and Howler), this is a small Web Audio
// player that keeps the package's behavior:
// - files load once the page has loaded (so they never slow it down), and are decoded ahead of time;
// - a press sound on pointerdown, and its release on that same pointer's next pointerup or pointercancel, listened
//   for on the whole window, so the release plays even if the pointer slid off, and a stray pointerup on the button
//   (say, the end of a text selection) plays nothing;
// plus a few things it doesn't do: only the main button, Space sounds like a press and release (as it moves the
// button), Enter clicks once, and nothing plays before the browser allows sound (it unlocks on the first tap, click
// or key; iPhones only on lifting a finger, and they stay silent with the ring switch off).
//
// Use: <button {@attach buttonSound(SOUNDS.ps5Dull)}> and <input {@attach typingSound(KEYBOARDS.hi75)}>. Add a sound by
// copying its mp3 from the button-sounds repo (package/assets) and its sample count (package/src/core/sprite-data.ts).

export type Sound = { url: string; samples: number };
export const SOUNDS = {
	ps5Dull: { url: ps5DullUrl, samples: 7 },
	/** A light mouse click (Logitech MX Master 3), for small controls. */
	mxMaster3: { url: mxMaster3Url, samples: 4 }
} satisfies Record<string, Sound>;

/**
 * A keyboard: its ordinary keys (the "-soft" recording), its wide keys (Shift, Enter, Backspace, Tab and Caps Lock: the Halo's
 * own Shift recording, or "-medium" for keyboards without one), and its space bar ("-space"). wideChoices are the
 * recordings it has that could play for the wide keys instead (the /sounds page lets you try each).
 */
export type Keyboard = { name: string; keys: Sound; wide: Sound; space: Sound; wideChoices: Record<string, Sound> };

const hi75 = {
	soft: { url: hi75SoftUrl, samples: 7 },
	medium: { url: hi75MediumUrl, samples: 8 },
	hard: { url: hi75HardUrl, samples: 6 },
	space: { url: hi75SpaceUrl, samples: 6 }
};
const halo = {
	soft: { url: haloSoftUrl, samples: 6 },
	shift: { url: haloShiftUrl, samples: 7 },
	hard: { url: haloHardUrl, samples: 6 },
	space: { url: haloSpaceUrl, samples: 7 }
};
const uhk = {
	soft: { url: uhkSoftUrl, samples: 6 },
	medium: { url: uhkMediumUrl, samples: 7 },
	space: { url: uhkSpaceUrl, samples: 4 }
};
const asus = {
	soft: { url: asusKbdSoftUrl, samples: 8 },
	medium: { url: asusKbdMediumUrl, samples: 6 },
	hard: { url: asusKbdHardUrl, samples: 5 },
	space: { url: asusKbdSpaceUrl, samples: 6 }
};

export const KEYBOARDS = {
	hi75: {
		name: 'EPOMAKER x LEOBOG Hi75',
		keys: hi75.soft,
		wide: hi75.medium,
		space: hi75.space,
		wideChoices: { soft: hi75.soft, medium: hi75.medium, hard: hi75.hard }
	},
	halo: {
		name: 'NuPhy Halo75 V2',
		keys: halo.soft,
		wide: halo.shift,
		space: halo.space,
		wideChoices: { soft: halo.soft, shift: halo.shift, hard: halo.hard }
	},
	uhk: {
		name: 'UHK60',
		keys: uhk.soft,
		wide: uhk.medium,
		space: uhk.space,
		wideChoices: { soft: uhk.soft, medium: uhk.medium }
	},
	asus: {
		name: 'ASUS rubber dome',
		keys: asus.soft,
		wide: asus.medium,
		space: asus.space,
		wideChoices: { soft: asus.soft, medium: asus.medium, hard: asus.hard }
	}
} satisfies Record<string, Keyboard>;
const WIDE_KEYS = new Set(['Shift', 'Enter', 'Backspace', 'Tab', 'CapsLock']);

const PRESS = [0, 0.19] as const; // offset into each second, and length
const RELEASE = [0.2, 0.79] as const;
/** volume can be a function, read on every play, so a slider can change it live. */
type Options = { volume?: number | (() => number); pitch?: number };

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

// One audio context for the whole page (these sounds and the guitar's: guitar-sound.ts), so a tap anywhere unlocks
// all of it. Browsers only let it start in answer to a tap, click or key (iPhones: on lifting a finger), so every one
// of those tries again, which also brings it back after the phone suspends it (a call, the page in the background).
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
/** The page's audio context (made now if need be; it runs once a tap, click or key unlocks it). */
export function audioContext(): AudioContext {
	listenForUnlock();
	ctx ??= new AudioContext();
	if (ctx.state !== 'running') ctx.resume().catch(() => {});
	return ctx;
}
/**
 * Lets the page's sound play with an iPhone's ring switch on silent, like a video does (Safari's Audio Session API;
 * elsewhere it does nothing). Only for sound someone asked for, like playing the guitar: it also pauses any music
 * they had playing, so the buttons' clicks don't do it (they stay quiet on silent, like the phone's own keyboard).
 */
export function playThroughSilentMode() {
	const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
	if (session && session.type !== 'playback') session.type = 'playback';
}

const randomSample = (sound: Sound) => Math.floor(Math.random() * sound.samples);

/** Plays one sample's press or release (a random sample unless one is given). */
function play(
	sound: Sound,
	[at, length]: readonly [number, number],
	{ volume = 0.4, pitch = 0.05 }: Options,
	sample = randomSample(sound)
) {
	const pending = buffers.get(sound.url);
	if (!pending || !ctx) return;
	pending.then((buffer) => {
		if (!buffer || !ctx || ctx.state !== 'running') return; // never queue sound to burst out later
		const gainValue = typeof volume === 'function' ? volume() : volume;
		if (gainValue <= 0) return;
		const source = ctx.createBufferSource();
		const gain = ctx.createGain();
		source.buffer = buffer;
		source.playbackRate.value = 1 + (Math.random() * 2 - 1) * pitch;
		gain.gain.value = gainValue;
		source.connect(gain).connect(ctx.destination);
		source.start(0, 1 + sample + at, length);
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
				if (down.button !== 0 || el.matches(':disabled')) return;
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

/**
 * Typing that sounds like a real keyboard, on any element that takes keys (an input, a textarea, anything
 * contenteditable): each key's press on keydown, and the release of that same recorded keystroke on its keyup. The
 * wide keys and the space bar have their own recordings. Held keys don't repeat the sound (a real key only goes down once). A key let go
 * after the box lost focus still gets its release (keyup is listened for on the whole window while keys are down).
 * On-screen keyboards that don't say which key went down (Android sends "Unidentified") get a quick press and release.
 */
/** The shortest a keystroke sounds, press to release (ms). */
const MIN_PRESS = 90;

/** The site's keyboard, for its text boxes (swap it here). */
export const SITE_KEYBOARD: Keyboard = KEYBOARDS.hi75;

export const typingSound =
	(keyboard: Keyboard, options: Options = {}): Attachment<HTMLElement> =>
	(el) => {
		load(keyboard.keys);
		load(keyboard.wide);
		load(keyboard.space);
		listenForUnlock();
		const off = new AbortController();
		const { signal } = off;
		// Keys that are down, by physical key: which recording and sample they pressed (and when), for the matching
		// release. A release always comes at least MIN_PRESS after its press, so a key reported down and up at once
		// (Caps Lock on a Mac, every key on a phone's keyboard) still sounds like a whole keystroke.
		const down = new Map<string, [Sound, number, number]>();
		const letGo = (sound: Sound, sample: number, at: number) =>
			setTimeout(() => play(sound, RELEASE, options, sample), Math.max(0, at + MIN_PRESS - performance.now()));

		const release = (e: KeyboardEvent) => {
			// Macs send no keyup for keys let go while Command is held (Cmd+C), so letting go of Command lets go of all.
			for (const code of e.key === 'Meta' ? [...down.keys()] : [e.code]) {
				const pressed = down.get(code);
				if (!pressed) continue;
				down.delete(code);
				letGo(...pressed);
			}
			if (!down.size) removeEventListener('keyup', release, true);
		};
		el.addEventListener(
			'keydown',
			(e) => {
				if (e.repeat || e.isComposing) return;
				const sound =
					e.code === 'Space' || e.key === ' ' ? keyboard.space : WIDE_KEYS.has(e.key) ? keyboard.wide : keyboard.keys;
				const sample = randomSample(sound);
				play(sound, PRESS, options, sample);
				if (!e.code || e.key === 'Unidentified' || e.key === 'Process') {
					letGo(sound, sample, performance.now());
					return;
				}
				if (!down.size) addEventListener('keyup', release, { capture: true, signal });
				down.set(e.code, [sound, sample, performance.now()]);
			},
			{ signal }
		);
		return () => off.abort();
	};
