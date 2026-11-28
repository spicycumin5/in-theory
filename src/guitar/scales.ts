import { NoteName, formatName, mod12, pcOf, transposeName } from '../theory/notes';
import { MAX_FRET, STRINGS, TUNING, fretMidi } from './fretboard';

// Scale degree -> [semitones above root, letter steps above root].
const SD: Record<string, readonly [number, number]> = {
  '1': [0, 0],
  b2: [1, 1],
  '2': [2, 1],
  b3: [3, 2],
  '3': [4, 2],
  '4': [5, 3],
  '#4': [6, 3],
  b5: [6, 4],
  '5': [7, 4],
  b6: [8, 5],
  '6': [9, 5],
  b7: [10, 6],
  '7': [11, 6],
};

export interface ScaleInfo {
  id: string;
  name: string;
  group: string;
  degrees: string[];
  /** The note that gives the scale its color, highlighted on the neck. */
  character?: string;
  about: string;
  /** Degrees that are extra "passing" notes on top of a pentatonic box (blues b5). */
  extra?: string[];
}

const D = (s: string) => s.split(' ');

export const SCALES: ScaleInfo[] = [
  {
    id: 'minpent',
    name: 'Minor pentatonic',
    group: 'Pentatonic & blues',
    degrees: D('1 b3 4 5 b7'),
    about: 'Five notes, no half steps, so nothing clashes. Box 1 (root under your 1st finger on the 6th string) is home base for rock and blues soloing.',
  },
  {
    id: 'majpent',
    name: 'Major pentatonic',
    group: 'Pentatonic & blues',
    degrees: D('1 2 3 5 6'),
    about: 'Same shapes as the minor pentatonic, three frets lower (A minor pent = C major pent). Country, soul and sweet-sounding melodies.',
  },
  {
    id: 'blues',
    name: 'Blues scale',
    group: 'Pentatonic & blues',
    degrees: D('1 b3 4 b5 5 b7'),
    extra: ['b5'],
    character: 'b5',
    about: 'Minor pentatonic plus the b5 "blue note". Slide or bend through it rather than landing on it.',
  },
  {
    id: 'ionian',
    name: 'Major (Ionian)',
    group: 'Major modes',
    degrees: D('1 2 3 4 5 6 7'),
    character: '7',
    about: 'The reference scale. Every mode below is this same set of notes started from a different degree.',
  },
  {
    id: 'dorian',
    name: 'Dorian',
    group: 'Major modes',
    degrees: D('1 2 b3 4 5 6 b7'),
    character: '6',
    about: 'Minor with a natural 6: the sound of m7 vamps, funk and "So What". Play minor pentatonic and add the 6 and the 9.',
  },
  {
    id: 'phrygian',
    name: 'Phrygian',
    group: 'Major modes',
    degrees: D('1 b2 b3 4 5 b6 b7'),
    character: 'b2',
    about: 'Minor with a b2, the dark half-step above the root. Flamenco and metal.',
  },
  {
    id: 'lydian',
    name: 'Lydian',
    group: 'Major modes',
    degrees: D('1 2 3 #4 5 6 7'),
    character: '#4',
    about: 'Major with a #4: dreamy and floating. Use it over maj7#11 chords.',
  },
  {
    id: 'mixolydian',
    name: 'Mixolydian',
    group: 'Major modes',
    degrees: D('1 2 3 4 5 6 b7'),
    character: 'b7',
    about: 'Major with a b7: the dominant-7 scale. Mix it with the minor pentatonic for blues-rock.',
  },
  {
    id: 'aeolian',
    name: 'Natural minor (Aeolian)',
    group: 'Major modes',
    degrees: D('1 2 b3 4 5 b6 b7'),
    character: 'b6',
    about: 'The plain minor scale. The b6 makes it sadder than Dorian.',
  },
  {
    id: 'locrian',
    name: 'Locrian',
    group: 'Major modes',
    degrees: D('1 b2 b3 4 b5 b6 b7'),
    character: 'b5',
    about: 'The m7b5 scale. Unstable because of the b5, so it lives over half-diminished chords in minor ii–V–i.',
  },
  {
    id: 'harmonic',
    name: 'Harmonic minor',
    group: 'Minor scales',
    degrees: D('1 2 b3 4 5 b6 7'),
    character: '7',
    about: 'Natural minor with a raised 7, which gives a real V7 in minor. The b6–7 jump is the exotic sound.',
  },
  {
    id: 'melodic',
    name: 'Melodic minor',
    group: 'Minor scales',
    degrees: D('1 2 b3 4 5 6 7'),
    character: '7',
    about: 'Minor with a major 6 and 7 (jazz melodic minor). Its modes give the altered and lydian-dominant sounds.',
  },
];

export const scaleById = (id: string) => SCALES.find((s) => s.id === id)!;

export interface ScaleNote {
  string: number;
  fret: number;
  midi: number;
  degree: string;
  name: string;
}

export interface ScalePosition {
  name: string;
  notes: ScaleNote[];
  lo: number;
  hi: number;
}

const semisOf = (d: string) => SD[d][0];
const noteNameOf = (root: NoteName, d: string) => formatName(transposeName(root, SD[d][0], SD[d][1]));

/** All the notes of a scale on the neck. */
export function wholeNeck(root: NoteName, scale: ScaleInfo, hi = MAX_FRET): ScaleNote[] {
  const rpc = pcOf(root);
  const byPc = new Map(scale.degrees.map((d) => [mod12(rpc + semisOf(d)), d]));
  const out: ScaleNote[] = [];
  for (const s of STRINGS) {
    for (let f = 0; f <= hi; f++) {
      const d = byPc.get(mod12(fretMidi(s, f)));
      if (d) out.push({ string: s, fret: f, midi: fretMidi(s, f), degree: d, name: noteNameOf(root, d) });
    }
  }
  return out;
}

/**
 * N-notes-per-string positions: start on scale degree `start` on the low E string and take the next
 * `perString` scale notes on each string. 2 per string gives the 5 pentatonic boxes; 3 per string gives
 * the 7 three-notes-per-string patterns.
 */
function nps(root: NoteName, degrees: string[], start: number, perString: number): ScaleNote[] {
  const rpc = pcOf(root);
  const n = degrees.length;
  const firstPc = mod12(rpc + semisOf(degrees[start]));
  let base = TUNING[0] + mod12(firstPc - TUNING[0]);
  for (let attempt = 0; attempt < 2; attempt++) {
    const out: ScaleNote[] = [];
    let midi = base;
    let idx = start;
    for (const s of STRINGS) {
      for (let k = 0; k < perString; k++) {
        const d = degrees[idx % n];
        out.push({ string: s, fret: midi - TUNING[s], midi, degree: d, name: noteNameOf(root, d) });
        const nextD = degrees[(idx + 1) % n];
        midi += mod12(semisOf(nextD) - semisOf(d)) || 12;
        idx++;
      }
    }
    if (out.every((x) => x.fret >= 0)) return out;
    base += 12;
  }
  throw new Error('No position found');
}

function bounds(notes: ScaleNote[]) {
  const fr = notes.map((n) => n.fret);
  return { lo: Math.min(...fr), hi: Math.max(...fr) };
}

/** The standard positions for a scale, ordered up the neck starting from the root. */
export function scalePositions(root: NoteName, scale: ScaleInfo): ScalePosition[] {
  const extra = new Set(scale.extra ?? []);
  const core = scale.degrees.filter((d) => !extra.has(d));
  const perString = core.length === 5 ? 2 : 3;
  const positions = core.map((_, i) => {
    let notes = nps(root, core, i, perString);
    if (extra.size) {
      // Add the extra notes that fall inside the box's fret range.
      const { lo, hi } = bounds(notes);
      const all = wholeNeck(root, scale, 24).filter((x) => extra.has(x.degree) && x.fret >= lo && x.fret <= hi);
      notes = [...notes, ...all].sort((a, b) => a.midi - b.midi);
    }
    return { notes, ...bounds(notes) };
  });
  return positions.map((p, i) => ({
    ...p,
    name: perString === 2 ? `Box ${i + 1}` : `3NPS ${i + 1} (from ${core[i]})`,
  }));
}

/** Chord tones of the scale's own 7th chord (or triad): degrees built on letter steps 1-3-5-7. */
export function arpeggioDegrees(scale: ScaleInfo): Set<string> {
  const out = new Set<string>();
  for (const step of [0, 2, 4, 6]) {
    const ds = scale.degrees.filter((d) => SD[d][1] === step && !(scale.extra ?? []).includes(d));
    if (ds.length) out.add(ds[0]);
  }
  return out;
}

export const scaleSemis = semisOf;
