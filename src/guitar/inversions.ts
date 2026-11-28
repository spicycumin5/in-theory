import { Chord, DEGREES, Degree, degreeNote, makeChord } from '../theory/chords';
import { NoteName, mod12, pcOf } from '../theory/notes';
import { InversionInfo, inversionInfo, stackTones } from '../theory/inversions';
import { MAX_FRET, TUNING } from './fretboard';
import { GuitarShape, fretted, makeShape } from './shapes';

export interface StringSet {
  id: string;
  name: string;
  strings: number[];
}

/** Adjacent three-string sets for close-position triads. */
export const TRIAD_SETS: StringSet[] = [
  { id: '321', name: 'Strings 3-2-1', strings: [3, 4, 5] },
  { id: '432', name: 'Strings 4-3-2', strings: [2, 3, 4] },
  { id: '543', name: 'Strings 5-4-3', strings: [1, 2, 3] },
  { id: '654', name: 'Strings 6-5-4', strings: [0, 1, 2] },
];

/** Four-string sets for drop-2 seventh chords. */
export const SEVENTH_SETS: StringSet[] = [
  { id: '4321', name: 'Drop 2 · strings 4-3-2-1', strings: [2, 3, 4, 5] },
  { id: '5432', name: 'Drop 2 · strings 5-4-3-2', strings: [1, 2, 3, 4] },
  { id: '6543', name: 'Drop 2 · strings 6-5-4-3', strings: [0, 1, 2, 3] },
];

export interface GuitarInversion {
  /** 0 = root position, 1 = 1st inversion, … (by the bass note). */
  index: number;
  info: InversionInfo;
  chord: Chord;
  shape: GuitarShape;
}

/**
 * Every inversion of a triad (close position) or seventh chord (drop 2) on a string set, at every
 * position up the neck, ordered by fret.
 */
export function guitarInversions(root: NoteName, suffix: string, set: StringSet): GuitarInversion[] {
  const base = makeChord(root, suffix);
  const tones = stackTones(base);
  const kind = tones.length >= 4 ? 'seventh' : 'triad';
  if (tones.length !== set.strings.length) return [];
  const rpc = pcOf(root);
  const pc = (d: Degree) => mod12(rpc + DEGREES[d][0]);
  const out: GuitarInversion[] = [];
  const seen = new Set<string>();

  tones.forEach((_, k) => {
    const close = [...tones.slice(k), ...tones.slice(0, k)];
    // Drop 2: the second voice from the top drops an octave and becomes the bass.
    const order = close.length === 4 ? [close[2], close[0], close[1], close[3]] : close;
    const bass = order[0];
    const index = tones.indexOf(bass);
    const s0 = set.strings[0];
    for (let f0 = 0; f0 <= MAX_FRET; f0++) {
      if (mod12(TUNING[s0] + f0) !== pc(bass)) continue;
      const frets = [-1, -1, -1, -1, -1, -1];
      frets[s0] = f0;
      let prev = TUNING[s0] + f0;
      let ok = true;
      for (let i = 1; i < order.length; i++) {
        let m = prev + 1;
        while (mod12(m) !== pc(order[i])) m++;
        const f = m - TUNING[set.strings[i]];
        if (f < 0) {
          ok = false;
          break;
        }
        frets[set.strings[i]] = f;
        prev = m;
      }
      const fr = fretted(frets);
      if (!ok || Math.max(...frets) > MAX_FRET + 2 || (fr.length && Math.max(...fr) - Math.min(...fr) > 4)) continue;
      const key = frets.join(',');
      if (seen.has(key)) continue;
      seen.add(key);
      const chord = makeChord(root, suffix, 4, index === 0 ? undefined : degreeNote(base, bass));
      const info = inversionInfo(kind, index);
      const shape = makeShape(chord, frets, info.name, 'template');
      if (shape) out.push({ index, info, chord, shape });
    }
  });
  const low = (s: GuitarShape) => Math.min(...s.frets.filter((f) => f >= 0));
  return out.sort((a, b) => low(a.shape) - low(b.shape));
}
