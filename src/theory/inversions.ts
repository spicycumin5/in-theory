import { Chord, DEGREES, Degree, degreeNote, makeChord } from './chords';
import { NoteName, mod12, pcOf, spelledMidiName } from './notes';

export interface InvQuality {
  suffix: string;
  name: string;
  kind: 'triad' | 'seventh';
}

export const INV_QUALITIES: InvQuality[] = [
  { suffix: '', name: 'Major', kind: 'triad' },
  { suffix: 'm', name: 'Minor', kind: 'triad' },
  { suffix: 'dim', name: 'Diminished', kind: 'triad' },
  { suffix: 'aug', name: 'Augmented', kind: 'triad' },
  { suffix: 'sus4', name: 'Sus4', kind: 'triad' },
  { suffix: 'maj7', name: 'Maj7', kind: 'seventh' },
  { suffix: 'm7', name: 'm7', kind: 'seventh' },
  { suffix: '7', name: 'Dominant 7', kind: 'seventh' },
  { suffix: 'm7b5', name: 'm7b5', kind: 'seventh' },
  { suffix: 'dim7', name: 'dim7', kind: 'seventh' },
];

export interface InversionInfo {
  name: string;
  /** Figured-bass symbol, e.g. "6" or "4/3". */
  figure: string;
  about: string;
}

const TRIAD_INFO: InversionInfo[] = [
  { name: 'Root position', figure: '5/3', about: 'Root in the bass. Stable and final: the "home" sound used at cadences.' },
  {
    name: '1st inversion',
    figure: '6',
    about: '3rd in the bass. Lighter and less final. Its best use is smoothing a bass line: C/E sits neatly between C and F, or between Dm and F.',
  },
  {
    name: '2nd inversion',
    figure: '6/4',
    about:
      '5th in the bass. Unstable, the bass wants to move. Three classic uses: passing (between two positions of another chord), over a pedal bass, and the cadential 6/4 (C/G before G7 → C).',
  },
];

const SEVENTH_INFO: InversionInfo[] = [
  { name: 'Root position', figure: '7', about: 'Root in the bass. The full, grounded sound.' },
  { name: '1st inversion', figure: '6/5', about: '3rd in the bass. For a dominant, that bass note is the leading tone: G7/B rises straight to C.' },
  { name: '2nd inversion', figure: '4/3', about: '5th in the bass. The smoothest, most "inner" sounding position. Useful as a passing chord between two positions of the tonic.' },
  {
    name: '3rd inversion',
    figure: '4/2',
    about: '7th in the bass. The bass note is a dissonance that has to step down: G7/F → C/E. Great for descending bass lines.',
  },
];

export function inversionInfo(kind: 'triad' | 'seventh', index: number): InversionInfo {
  return (kind === 'triad' ? TRIAD_INFO : SEVENTH_INFO)[index];
}

export interface InvNote {
  midi: number;
  label: Degree;
  name: string;
}

export interface Inversion {
  index: number;
  info: InversionInfo;
  /** The chord with its bass note set (a slash chord for inversions). */
  chord: Chord;
  bass: Degree;
  /** Close position, bass note first. */
  notes: InvNote[];
}

/** Chord tones in stacking order (1-3-5-7). */
export function stackTones(c: Chord): Degree[] {
  return [...c.degrees].sort((a, b) => DEGREES[a][1] - DEGREES[b][1]);
}

/** Every inversion of a chord in close position, starting from the lowest bass note at or above `lowest`. */
export function inversions(root: NoteName, suffix: string, lowest = 55): Inversion[] {
  const base = makeChord(root, suffix);
  const tones = stackTones(base);
  const kind = tones.length >= 4 ? 'seventh' : 'triad';
  const rpc = pcOf(root);
  return tones.map((bass, k) => {
    const order = [...tones.slice(k), ...tones.slice(0, k)];
    const midis: number[] = [];
    for (const d of order) {
      const pc = mod12(rpc + DEGREES[d][0]);
      let m = midis.length ? midis[midis.length - 1] + 1 : lowest;
      while (mod12(m) !== pc) m++;
      midis.push(m);
    }
    const bassName = degreeNote(base, bass);
    const chord = makeChord(root, suffix, 4, k === 0 ? undefined : bassName);
    return {
      index: k,
      info: inversionInfo(kind, k),
      chord,
      bass,
      notes: order.map((d, i) => ({ midi: midis[i], label: d, name: spelledMidiName(midis[i], degreeNote(base, d)) })),
    };
  });
}
