import { mod12 } from '../theory/notes';

// Strings are indexed low to high: 0 = low E (6th string) … 5 = high e (1st string).
export const TUNING = [40, 45, 50, 55, 59, 64];
export const STRING_NAMES = ['E', 'A', 'D', 'G', 'B', 'e'];
export const STRINGS = [0, 1, 2, 3, 4, 5];
export const MAX_FRET = 15;
export const INLAYS = [3, 5, 7, 9, 15, 17, 19, 21];
export const DOUBLE_INLAYS = [12, 24];

/** "6th string", "5th string", … for string index 0 … 5. */
export const stringNumber = (s: number) => 6 - s;
export const stringLabel = (s: number) => `${stringNumber(s)}${['th', 'th', 'th', 'rd', 'nd', 'st'][s]} string`;

export const fretMidi = (s: number, f: number) => TUNING[s] + f;
export const posKey = (s: number, f: number) => `${s}:${f}`;

export interface FretPos {
  string: number;
  fret: number;
}

/** Every place a pitch class sounds between two frets. */
export function positionsOfPc(pc: number, lo = 0, hi = MAX_FRET): FretPos[] {
  const out: FretPos[] = [];
  for (const s of STRINGS) for (let f = lo; f <= hi; f++) if (mod12(fretMidi(s, f)) === mod12(pc)) out.push({ string: s, fret: f });
  return out;
}

/** The lowest fret at or above `min` where a pitch class sits on a string. */
export const fretOf = (s: number, pc: number, min = 0) => min + mod12(pc - TUNING[s] - min);

export type Role = 'root' | 'guide' | 'chord' | 'tension';

/** How a degree label works in a chord: root, guide tone (3rd/7th), plain chord tone, or color tone. */
export function roleOf(label: string | null | undefined): Role {
  if (!label) return 'chord';
  if (label === '1') return 'root';
  if (['3', 'b3', '7', 'b7', 'bb7', '4', '2'].includes(label)) return 'guide';
  if (['5', '6'].includes(label)) return 'chord';
  return 'tension';
}
