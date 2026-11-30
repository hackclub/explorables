// Guitar notes for the guitar string explorable (and the /sounds page, which compares the choices). Recorded samples,
// one per note (assets/sounds/guitar, see CREDITS.txt there), or a plucked string made on the spot (Karplus-Strong).
// A note between samples plays the nearest one, sped up or slowed down. Everything goes through one volume, so
// turning the sound off silences notes already ringing; each voice (a string) stops its old note when it plays a new
// one, as a real string does. Files load only when asked (preload), never with the page.
import { audioContext, playThroughSilentMode } from '#lib/sounds.ts';

export type GuitarSound = { name: string; credit?: string; notes: Map<number, string> | null };

const files = (all: Record<string, string>) =>
	new Map(Object.entries(all).map(([path, url]) => [Number(path.match(/(\d+)\.mp3$/)?.[1]), url]));
const acousticFiles = import.meta.glob('./assets/sounds/guitar/acoustic/*.mp3', {
	eager: true,
	query: '?url',
	import: 'default'
}) as Record<string, string>;
const steelFiles = import.meta.glob('./assets/sounds/guitar/steel/*.mp3', {
	eager: true,
	query: '?url',
	import: 'default'
}) as Record<string, string>;
const nylonFiles = import.meta.glob('./assets/sounds/guitar/nylon/*.mp3', {
	eager: true,
	query: '?url',
	import: 'default'
}) as Record<string, string>;

export const GUITAR_SOUNDS = {
	acoustic: {
		name: 'Acoustic (recorded)',
		credit: 'tonejs-instruments, CC BY 3.0',
		notes: files(acousticFiles)
	},
	steel: { name: 'Steel string (FluidR3)', credit: 'FluidR3_GM, CC BY 3.0', notes: files(steelFiles) },
	nylon: { name: 'Nylon string (FluidR3)', credit: 'FluidR3_GM, CC BY 3.0', notes: files(nylonFiles) },
	synth: { name: 'Synthesized (no files)', notes: null }
} satisfies Record<string, GuitarSound>;
export type GuitarSoundName = keyof typeof GUITAR_SOUNDS;

// The page's one audio context (sounds.ts), so a tap anywhere on the page has already unlocked it by the time the
// guitar is played; a note played before then waits and sounds the moment it unlocks (iPhones: lifting the finger).
let context: AudioContext | null = null;
let master: GainNode | null = null;
let level = 1;
function audio() {
	context ??= audioContext();
	if (context.state !== 'running') context.resume().catch(() => {});
	if (!master) {
		master = context.createGain();
		master.gain.value = level;
		master.connect(context.destination);
	}
	return { context, master };
}

/** The volume for every note, 0 to 1, notes already ringing included (eased, so it never clicks). */
export function setGuitarVolume(volume: number) {
	level = volume;
	if (context && master) master.gain.setTargetAtTime(volume, context.currentTime, 0.02);
}

const decoded = new Map<string, Promise<AudioBuffer | null>>();
function load(url: string) {
	let buffer = decoded.get(url);
	if (!buffer) {
		const { context } = audio();
		buffer = fetch(url)
			.then((response) => response.arrayBuffer())
			.then((data) => context.decodeAudioData(data))
			.catch(() => null);
		decoded.set(url, buffer);
	}
	return buffer;
}
/** Starts loading a sound's files (call it when the guitar is about to be played, so the first note isn't late). */
export function preload(name: GuitarSoundName) {
	const notes = GUITAR_SOUNDS[name].notes;
	if (notes) for (const url of notes.values()) load(url);
}

// The plucked string made on the spot: a burst of noise, softened and shaped like a pick near the bridge, fed back
// through a delay one wave long that softens it each time round; the last stretch fades out.
const made = new Map<number, AudioBuffer>();
function synthesized(context: AudioContext, hz: number) {
	const key = Math.round(hz * 100);
	let buffer = made.get(key);
	if (!buffer) {
		const rate = context.sampleRate;
		buffer = context.createBuffer(1, Math.round(rate * 4), rate);
		const out = buffer.getChannelData(0);
		const delay = Math.round(rate / hz);
		const pick = Math.max(1, Math.round(delay * 0.13));
		let previous = 0;
		for (let n = 0; n < delay; n++) {
			previous = 0.5 * (previous + (Math.random() * 2 - 1));
			out[n] = previous;
		}
		for (let n = delay - 1; n >= pick; n--) out[n] -= out[n - pick];
		for (let n = delay; n < out.length; n++) out[n] = 0.996 * 0.5 * (out[n - delay] + out[n - delay - 1]);
		const fadeFrom = out.length - Math.round(rate * 1.2);
		for (let n = 0; n < out.length; n++) {
			out[n] *= 0.45 * (n < fadeFrom ? 1 : 0.5 + 0.5 * Math.cos((Math.PI * (n - fadeFrom)) / (out.length - fadeFrom)));
		}
		made.set(key, buffer);
	}
	return buffer;
}

const ringing = new Map<string, AudioBufferSourceNode>();
/** Plays a note (Hz) on a voice (say, a string's name): the voice's last note stops, quickly but softly. */
export async function playGuitar(name: GuitarSoundName, hz: number, voice: string) {
	playThroughSilentMode(); // (someone's playing it: it should sound even with the phone on silent)
	const { context, master } = audio();
	const old = ringing.get(voice);
	if (old) {
		ringing.delete(voice);
		const damp = context.createGain();
		old.disconnect();
		old.connect(damp).connect(master);
		damp.gain.setTargetAtTime(0, context.currentTime, 0.02);
		old.stop(context.currentTime + 0.15);
	}
	const notes = GUITAR_SOUNDS[name].notes;
	const source = context.createBufferSource();
	if (notes) {
		const midi = 69 + 12 * Math.log2(hz / 440);
		let nearest = 0;
		for (const note of notes.keys()) if (Math.abs(note - midi) < Math.abs(nearest - midi)) nearest = note;
		const url = notes.get(nearest);
		const buffer = url ? await load(url) : null;
		if (!buffer) return;
		source.buffer = buffer;
		source.playbackRate.value = 2 ** ((midi - nearest) / 12);
	} else source.buffer = synthesized(context, hz);
	const gain = context.createGain();
	gain.gain.value = notes ? 0.9 : 1;
	source.connect(gain).connect(master);
	source.onended = () => ringing.get(voice) === source && ringing.delete(voice);
	ringing.set(voice, source);
	source.start();
}

/** Changes the pitch of a voice's ringing note (a finger put down or lifted on a ringing string: on a real guitar it
 * keeps ringing, at the new length's note), from one note (Hz) to another, quickly but smoothly. */
export function retuneGuitar(voice: string, fromHz: number, toHz: number) {
	const source = ringing.get(voice);
	if (!context || !source) return;
	const rate = source.playbackRate.value * (toHz / fromHz);
	source.playbackRate.setTargetAtTime(rate, context.currentTime, 0.008);
}
