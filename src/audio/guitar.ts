import * as Tone from 'tone';
import { GuitarShape } from '../guitar/shapes';
import { Pattern, Pluck, slotPlucks } from '../guitar/patterns';

// Acoustic guitar samples (tonejs-instruments on GitHub Pages); a plucky synth covers until they arrive.
let sampler: Tone.Sampler | null = null;
let synth: Tone.PolySynth | null = null;
let loaded = false;

function sampleUrls() {
  const urls: Record<string, string> = {};
  const names: [string, string][] = [
    ['C', 'C'],
    ['C#', 'Cs'],
    ['D', 'D'],
    ['D#', 'Ds'],
    ['E', 'E'],
    ['F', 'F'],
    ['F#', 'Fs'],
    ['G', 'G'],
    ['G#', 'Gs'],
    ['A', 'A'],
    ['A#', 'As'],
    ['B', 'B'],
  ];
  for (let o = 2; o <= 5; o++) {
    for (const [n, file] of names) {
      const midi = Tone.Frequency(`${n}${o}`).toMidi();
      // The set runs from D2 to D5.
      if (midi >= 38 && midi <= 74) urls[`${n}${o}`] = `${file}${o}.mp3`;
    }
  }
  return urls;
}

export async function ensureGuitar() {
  await Tone.start();
  if (!synth) {
    synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.002, decay: 0.9, sustain: 0.05, release: 0.6 },
    }).toDestination();
    synth.volume.value = -12;
  }
  if (!sampler) {
    sampler = new Tone.Sampler({
      urls: sampleUrls(),
      baseUrl: 'https://nbrosowsky.github.io/tonejs-instruments/samples/guitar-acoustic/',
      release: 0.8,
      onload: () => {
        loaded = true;
      },
    }).toDestination();
    sampler.volume.value = -2;
  }
}

const instrument = () => (loaded && sampler ? sampler : synth);
const freq = (m: number) => Tone.Frequency(m, 'midi').toFrequency();

export function pluck(midi: number, dur = 2, time = Tone.now(), velocity = 0.8) {
  instrument()?.triggerAttackRelease(freq(midi), dur, time, velocity);
}

/** Strum notes low to high (down) or high to low (up). */
export function strum(midis: number[], opts: { up?: boolean; spread?: number; dur?: number; time?: number; velocity?: number } = {}) {
  const t = opts.time ?? Tone.now();
  const order = [...midis].sort((a, b) => (opts.up ? b - a : a - b));
  order.forEach((m, i) => pluck(m, opts.dur ?? 2.4, t + i * (opts.spread ?? 0.025), opts.velocity ?? 0.75));
}

export function stopGuitar() {
  sampler?.releaseAll();
  synth?.releaseAll();
}

/** Play single notes one after another; returns a stop function. */
export function playLine(midis: number[], bpm: number, onIndex: (i: number | null) => void): () => void {
  const gap = 60 / bpm / 2;
  const start = Tone.now() + 0.05;
  midis.forEach((m, i) => pluck(m, gap * 2.5, start + i * gap));
  const timers = midis.map((_, i) => window.setTimeout(() => onIndex(i), (0.05 + i * gap) * 1000));
  timers.push(window.setTimeout(() => onIndex(null), (0.05 + midis.length * gap) * 1000));
  return () => {
    timers.forEach(clearTimeout);
    stopGuitar();
    onIndex(null);
  };
}

export interface PatternTick {
  chord: number;
  slot: number;
  strings: number[];
}

/**
 * Play a picking pattern over a list of shapes, one bar per shape. Audio is scheduled a bar ahead on the
 * Tone clock (so timing stays tight); the UI callback runs on timers.
 */
export function playPattern(
  shapes: GuitarShape[],
  pattern: Pattern,
  bpm: number,
  loop: boolean,
  onTick: (t: PatternTick | null) => void,
): () => void {
  const slotSec = 60 / bpm / pattern.sub;
  const barSec = slotSec * pattern.steps.length;
  let cancelled = false;
  const timers = new Set<number>();
  const later = (fn: () => void, sec: number) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      if (!cancelled) fn();
    }, Math.max(0, sec * 1000));
    timers.add(id);
  };
  let barTime = Tone.now() + 0.1;
  const bar = (i: number) => {
    if (cancelled) return;
    if (i >= shapes.length) {
      if (!loop || !shapes.length) return later(() => onTick(null), barTime - Tone.now());
      i = 0;
    }
    const shape = shapes[i];
    pattern.steps.forEach((hits, slot) => {
      const t = barTime + slot * slotSec;
      const plucks: Pluck[] = slotPlucks(shape, hits, slotSec);
      plucks.forEach((p) => pluck(p.midi, p.dur, t + p.offset, p.velocity));
      later(() => onTick({ chord: i, slot, strings: plucks.map((p) => p.string) }), t - Tone.now());
    });
    const next = barTime + barSec;
    barTime = next;
    // Schedule the next bar shortly before it starts.
    later(() => bar(i + 1), next - Tone.now() - 0.15);
  };
  bar(0);
  return () => {
    cancelled = true;
    timers.forEach(clearTimeout);
    stopGuitar();
    onTick(null);
  };
}

/** Strum a chord each time a counter fires: used for one-minute chord changes. */
export function playChanges(shapes: GuitarShape[], bpm: number, beatsEach: number, onBeat: (chord: number, beat: number) => void): () => void {
  const beat = 60 / bpm;
  let n = 0;
  let cancelled = false;
  let timer: number | undefined;
  let next = Tone.now() + 0.1;
  const tick = () => {
    if (cancelled) return;
    const chord = Math.floor(n / beatsEach) % shapes.length;
    const b = n % beatsEach;
    if (b === 0) strum(shapes[chord].midis, { time: next, velocity: 0.8 });
    const here = n;
    window.setTimeout(() => !cancelled && onBeat(chord, here % beatsEach), Math.max(0, (next - Tone.now()) * 1000));
    n++;
    next += beat;
    timer = window.setTimeout(tick, Math.max(0, (next - Tone.now() - 0.1) * 1000));
  };
  tick();
  return () => {
    cancelled = true;
    clearTimeout(timer);
    stopGuitar();
  };
}
