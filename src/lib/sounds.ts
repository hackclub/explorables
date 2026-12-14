import type { Attachment } from 'svelte/attachments';
import guitarToggleOffUrl from '#lib/assets/sounds/guitar-toggle-off.mp3';
import guitarToggleOnUrl from '#lib/assets/sounds/guitar-toggle-on.mp3';
import hi75MediumUrl from '#lib/assets/sounds/hi75-medium.mp3';
import hi75SoftUrl from '#lib/assets/sounds/hi75-soft.mp3';
import hi75SpaceUrl from '#lib/assets/sounds/hi75-space.mp3';
import mxMaster3Url from '#lib/assets/sounds/mx-master-3.mp3';
import ps5DullUrl from '#lib/assets/sounds/ps5-dull.mp3';

type Sound = { url: string; samples: number };
export const SOUNDS = {
	ps5Dull: { url: ps5DullUrl, samples: 7 },
	mxMaster3: { url: mxMaster3Url, samples: 4 }
} satisfies Record<string, Sound>;

/** a toggle's sound for the state it's about to enter, chosen as it's pressed */
export type Toggle = { on: Sound; off: Sound; isOn: (el: Element) => boolean };
export const GUITAR_TOGGLE = {
	on: { url: guitarToggleOnUrl, samples: 6 },
	off: { url: guitarToggleOffUrl, samples: 6 }
} satisfies Record<string, Sound>;

type Keyboard = { keys: Sound; wide: Sound; space: Sound };
export const SITE_KEYBOARD: Keyboard = {
	keys: { url: hi75SoftUrl, samples: 7 },
	wide: { url: hi75MediumUrl, samples: 8 },
	space: { url: hi75SpaceUrl, samples: 6 }
};
const WIDE_KEYS = new Set(['Shift', 'Enter', 'Backspace', 'Tab', 'CapsLock']);

// sprites hold 1s of silence, then one sample per second: press at 0s for 0.19s, release at 0.2s for 0.79s
const PRESS = [0, 0.19] as const;
const RELEASE = [0.2, 0.79] as const;

const buffers = new Map<string, Promise<AudioBuffer | null>>();
let decoder: OfflineAudioContext | null = null;
function load(sound: Sound) {
	if (buffers.has(sound.url)) return;
	const pageLoaded = new Promise<void>((resolve) => {
		if (document.readyState === 'complete') setTimeout(resolve, 0);
		else addEventListener('load', () => resolve(), { once: true });
	});
	buffers.set(
		sound.url,
		pageLoaded
			.then(() => fetch(sound.url))
			.then((response) => response.arrayBuffer())
			.then((data) => {
				decoder ??= new OfflineAudioContext(2, 1, 44100);
				return decoder.decodeAudioData(data);
			})
			.catch(() => null)
	);
}

let ctx: AudioContext | null = null;
let unlocking = false;
// audio can only start in a user gesture (ios: on touchend), and ios suspends it again in the background
function listenForUnlock() {
	if (unlocking) return;
	unlocking = true;
	const unlock = () => {
		try {
			audioContext();
		} catch {}
	};
	for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) {
		addEventListener(type, unlock, { capture: true, passive: true });
	}
}
export function audioContext(): AudioContext {
	listenForUnlock();
	ctx ??= new AudioContext();
	if (ctx.state !== 'running') ctx.resume().catch(() => {});
	return ctx;
}

const randomSample = (sound: Sound) => Math.floor(Math.random() * sound.samples);

function play(sound: Sound, [at, length]: readonly [number, number], sample = randomSample(sound)) {
	const pending = buffers.get(sound.url);
	const context = ctx;
	if (!pending || !context) return;
	pending.then((buffer) => {
		// a suspended context would queue the sound and play it on resume
		if (!buffer || context.state !== 'running') return;
		const source = context.createBufferSource();
		const gain = context.createGain();
		source.buffer = buffer;
		source.playbackRate.value = 1 + (Math.random() * 2 - 1) * 0.05;
		gain.gain.value = 0.4;
		source.connect(gain).connect(context.destination);
		source.start(0, 1 + sample + at, length);
	});
}

export const buttonSound =
	(sound: Sound): Attachment<HTMLElement> =>
	(el) => {
		load(sound);
		listenForUnlock();
		const off = new AbortController();
		const { signal } = off;

		el.addEventListener(
			'pointerdown',
			(down) => {
				if (down.button !== 0 || el.matches(':disabled, [aria-disabled="true"]')) return;
				play(sound, PRESS);
				const up = (e: PointerEvent) => {
					if (e.pointerId !== down.pointerId) return;
					removeEventListener('pointerup', up, true);
					removeEventListener('pointercancel', up, true);
					play(sound, RELEASE);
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
				play(sound, RELEASE);
			}
		};
		el.addEventListener(
			'keydown',
			(e) => {
				if (e.repeat) return;
				if (e.key === ' ') {
					spaceDown = true;
					play(sound, PRESS);
				} else if (e.key === 'Enter') {
					play(sound, PRESS);
					setTimeout(() => play(sound, RELEASE), 90);
				}
			},
			{ signal }
		);
		el.addEventListener('keyup', (e) => e.key === ' ' && spaceUp(), { signal });
		el.addEventListener('blur', spaceUp, { signal });
		return () => off.abort();
	};

/** plays each sound's press and release for any matching element inside, keyed by selector */
export const pressSounds =
	(sounds: Record<string, Sound | Toggle>): Attachment<HTMLElement> =>
	(root) => {
		for (const sound of Object.values(sounds)) {
			if ('isOn' in sound) {
				load(sound.on);
				load(sound.off);
			} else load(sound);
		}
		listenForUnlock();
		const off = new AbortController();
		const { signal } = off;
		const soundFor = (target: EventTarget | null) => {
			if (!(target instanceof Element)) return null;
			for (const [selector, sound] of Object.entries(sounds)) {
				const el = target.closest(selector);
				if (!el || !root.contains(el) || el.matches(':disabled, [aria-disabled="true"]')) continue;
				return 'isOn' in sound ? (sound.isOn(el) ? sound.off : sound.on) : sound;
			}
			return null;
		};
		root.addEventListener(
			'pointerdown',
			(down) => {
				const sound = down.button === 0 && soundFor(down.target);
				if (!sound) return;
				play(sound, PRESS);
				const up = (e: PointerEvent) => {
					if (e.pointerId !== down.pointerId) return;
					removeEventListener('pointerup', up, true);
					removeEventListener('pointercancel', up, true);
					play(sound, RELEASE);
				};
				addEventListener('pointerup', up, true);
				addEventListener('pointercancel', up, true);
			},
			{ signal }
		);
		root.addEventListener(
			'keydown',
			(e) => {
				const sound = !e.repeat && (e.key === 'Enter' || e.key === ' ') && soundFor(e.target);
				if (!sound) return;
				play(sound, PRESS);
				setTimeout(() => play(sound, RELEASE), 90);
			},
			{ signal }
		);
		return () => off.abort();
	};

// macos caps lock and phone keyboards send keydown and keyup together
const MIN_PRESS = 90;

/** a press and release together, for a toggle that flips without being pressed */
export function tap(sound: Sound) {
	load(sound);
	play(sound, PRESS);
	setTimeout(() => play(sound, RELEASE), MIN_PRESS);
}

export const typingSound =
	(keyboard: Keyboard): Attachment<HTMLElement> =>
	(el) => {
		load(keyboard.keys);
		load(keyboard.wide);
		load(keyboard.space);
		listenForUnlock();
		const off = new AbortController();
		const { signal } = off;
		const down = new Map<string, [Sound, number, number]>();
		const letGo = (sound: Sound, sample: number, at: number) =>
			setTimeout(() => play(sound, RELEASE, sample), Math.max(0, at + MIN_PRESS - performance.now()));

		const release = (e: KeyboardEvent) => {
			// macos sends no keyup for keys released while command is held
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
				play(sound, PRESS, sample);
				// android on-screen keyboards and imes give no key code to match a keyup to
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
