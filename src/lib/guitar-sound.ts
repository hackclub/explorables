import { audioContext } from '#lib/sounds.ts';

// one sample per midi note, named by note number
const NOTES = new Map(
	Object.entries(
		import.meta.glob<string>('./assets/sounds/guitar/acoustic/*.mp3', { eager: true, query: '?url', import: 'default' })
	).map(([path, url]) => [Number(path.match(/(\d+)\.mp3$/)?.[1]), url])
);

let master: GainNode | null = null;
let level = 1;
function audio() {
	try {
		const context = audioContext();
		if (!master) {
			master = context.createGain();
			master.gain.value = level;
			master.connect(context.destination);
		}
		return { context, master };
	} catch {
		return null;
	}
}

export function setGuitarVolume(volume: number) {
	level = volume;
	if (master) master.gain.setTargetAtTime(volume, master.context.currentTime, 0.02);
}

const decoded = new Map<string, Promise<AudioBuffer | null>>();
function load(url: string) {
	let buffer = decoded.get(url);
	if (!buffer) {
		buffer = fetch(url)
			.then((response) => response.arrayBuffer())
			.then((data) => audioContext().decodeAudioData(data))
			.catch(() => null);
		decoded.set(url, buffer);
	}
	return buffer;
}
export function preload() {
	for (const url of NOTES.values()) load(url);
}

const ringing = new Map<string, { source: AudioBufferSourceNode; gain: GainNode }>();
const latest = new Map<string, AudioBufferSourceNode>();
export async function playGuitar(hz: number, voice: string) {
	// safari audio session: plays with the ring switch on silent but pauses other audio
	const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
	if (session && session.type !== 'playback') session.type = 'playback';
	const nodes = audio();
	if (!nodes) return;
	const { context, master } = nodes;
	const old = ringing.get(voice);
	if (old) {
		ringing.delete(voice);
		old.gain.gain.setTargetAtTime(0, context.currentTime, 0.02);
		old.source.stop(context.currentTime + 0.15);
	}
	const source = context.createBufferSource();
	latest.set(voice, source);
	const midi = 69 + 12 * Math.log2(hz / 440);
	let nearest = 0;
	for (const note of NOTES.keys()) if (Math.abs(note - midi) < Math.abs(nearest - midi)) nearest = note;
	const url = NOTES.get(nearest);
	const buffer = url ? await load(url) : null;
	if (!buffer || latest.get(voice) !== source) return;
	source.buffer = buffer;
	source.playbackRate.value = 2 ** ((midi - nearest) / 12);
	const gain = context.createGain();
	gain.gain.value = 0.9;
	source.connect(gain).connect(master);
	source.onended = () => ringing.get(voice)?.source === source && ringing.delete(voice);
	ringing.set(voice, { source, gain });
	source.start();
}

export function retuneGuitar(voice: string, fromHz: number, toHz: number) {
	const source = ringing.get(voice)?.source;
	if (!source) return;
	const rate = source.playbackRate.value * (toHz / fromHz);
	source.playbackRate.setTargetAtTime(rate, source.context.currentTime, 0.008);
}
