import { CHORD_TYPES, Chord, DEGREES, Degree, chordSymbol, degreeNote, has, makeChord } from '../theory/chords';
import { NoteName, formatName, mod12, parseNoteName, pcOf, spelledMidiName } from '../theory/notes';
import { motionCost } from '../theory/voicings';
import { MAX_FRET, STRINGS, TUNING, fretMidi } from './fretboard';

export interface Barre {
  fret: number;
  from: number;
  to: number;
}

export interface GuitarShape {
  /** e.g. "Open", "E-shape", "Drop 2 · root on 4th string". */
  name: string;
  symbol: string;
  /** One per string, low E first; -1 = muted. */
  frets: number[];
  /** Finger per string (1–4), 0 for open or muted. */
  fingers: number[];
  barre?: Barre;
  /** Chord degree per string (null when muted). */
  labels: (string | null)[];
  /** Spelled note name per string. */
  names: (string | null)[];
  /** Sounding pitches, low to high. */
  midis: number[];
  source: 'open' | 'template' | 'found';
}

export const sounding = (frets: number[]) => STRINGS.filter((s) => frets[s] >= 0);
export const fretted = (frets: number[]) => frets.filter((f) => f > 0);
export const shapeKey = (frets: number[]) => frets.map((f) => (f < 0 ? 'x' : f)).join(',');

/** Average fretted position (0 for an all-open chord); used to keep progressions in one area of the neck. */
export function shapePosition(frets: number[]): number {
  const f = fretted(frets);
  return f.length ? f.reduce((a, b) => a + b, 0) / f.length : 0;
}

/** Parse "x32010" or "x,10,12,11,12,x" into frets. */
export function parseFrets(s: string): number[] {
  const parts = s.includes(',') ? s.split(',') : s.split('');
  return parts.map((p) => (p === 'x' ? -1 : parseInt(p, 10)));
}

/**
 * Assign fingers the way most players would: a barre when the lowest fret covers both the lowest and the
 * highest sounding strings (F, Bm) or the top strings (small F), then fingers 1–4 in order of fret and
 * string. Returns null if the chord needs more than four fingers.
 */
export function fingering(frets: number[]): { fingers: number[]; barre?: Barre } | null {
  const fr = fretted(frets);
  if (!fr.length) return { fingers: frets.map(() => 0) };
  const min = Math.min(...fr);
  const snd = sounding(frets);
  const lowS = snd[0];
  const highS = snd[snd.length - 1];
  const atMin = STRINGS.filter((s) => frets[s] === min);
  const covered = (from: number, to: number) => STRINGS.filter((s) => s >= from && s <= to).every((s) => frets[s] < 0 || frets[s] >= min);

  const withBarre = (barre?: Barre) => {
    const fingers = frets.map(() => 0);
    const under = (s: number) => !!barre && frets[s] === barre.fret && s >= barre.from && s <= barre.to;
    STRINGS.forEach((s) => under(s) && (fingers[s] = 1));
    const rest = STRINGS.filter((s) => frets[s] > 0 && !under(s));
    const first = barre ? 2 : 1;
    // One finger per note; if that needs more than four, let one finger flatten over adjacent strings on the same fret.
    let groups = rest.map((s) => [s]);
    if (first + groups.length - 1 > 4) {
      groups = [];
      for (const s of rest) {
        const g = groups.find((x) => frets[x[0]] === frets[s] && x.some((y) => Math.abs(y - s) === 1));
        if (g) g.push(s);
        else groups.push([s]);
      }
    }
    groups.sort((a, b) => frets[a[0]] - frets[b[0]] || a[0] - b[0]);
    if (first + groups.length - 1 > 4) return null;
    groups.forEach((g, i) => g.forEach((s) => (fingers[s] = first + i)));
    return { fingers, barre };
  };

  // The barre most players would use: across all strings (F, Bm), or the top two or more strings (small F).
  let preferred: Barre | undefined;
  if (atMin.length >= 2) {
    let top = 0;
    for (let i = snd.length - 1; i >= 0 && frets[snd[i]] === min; i--) top++;
    if (frets[lowS] === min && frets[highS] === min && covered(lowS, highS) && fr.length > 4) preferred = { fret: min, from: lowS, to: highS };
    else if (top >= 2 && fr.length > 3) preferred = { fret: min, from: snd[snd.length - top], to: highS };
  }
  const res = withBarre(preferred);
  if (res) return res;
  // Otherwise try laying the index finger across from the first string on the lowest fret (moved C- and G-shapes).
  if (atMin.length >= 2) {
    for (const to of [highS, atMin[atMin.length - 1]]) {
      if (covered(atMin[0], to)) {
        const r = withBarre({ fret: min, from: atMin[0], to });
        if (r) return r;
      }
    }
  }
  return null;
}

/** Which degree of the chord a pitch is, or null if it isn't in the chord. */
export function degreeLabel(c: Chord, midi: number): string | null {
  const iv = mod12(midi - pcOf(c.root));
  const d = c.degrees.find((x) => DEGREES[x][0] % 12 === iv);
  if (d) return d;
  if (c.bass && mod12(midi) === pcOf(c.bass)) return 'B';
  return null;
}

function nameOf(c: Chord, midi: number, label: string | null): string | null {
  if (!label) return null;
  const n: NoteName = label === 'B' ? c.bass! : degreeNote(c, label as Degree);
  return spelledMidiName(midi, n);
}

export function makeShape(c: Chord, frets: number[], name: string, source: GuitarShape['source']): GuitarShape | null {
  const fg = fingering(frets);
  if (!fg) return null;
  const labels = frets.map((f, s) => (f < 0 ? null : degreeLabel(c, fretMidi(s, f))));
  if (labels.some((l, s) => frets[s] >= 0 && l === null)) return null;
  return {
    name,
    symbol: chordSymbol(c),
    frets,
    fingers: fg.fingers,
    barre: fg.barre,
    labels,
    names: frets.map((f, s) => (f < 0 ? null : nameOf(c, fretMidi(s, f), labels[s]))),
    midis: sounding(frets).map((s) => fretMidi(s, frets[s])),
    source,
  };
}

// ---------------------------------------------------------------------------------------------
// Open chords

export interface OpenChord {
  symbol: string;
  frets: string;
  family: string;
  tip?: string;
}

export const OPEN_CHORDS: OpenChord[] = [
  { symbol: 'C', frets: 'x32010', family: 'Major', tip: 'The 3rd (E) is on the 4th string, 2nd fret.' },
  { symbol: 'A', frets: 'x02220', family: 'Major', tip: 'The 3rd (C#) is on the B string.' },
  { symbol: 'G', frets: '320003', family: 'Major', tip: 'The only 3rd (B) is the open B and the A string, 2nd fret.' },
  { symbol: 'E', frets: '022100', family: 'Major', tip: 'The 3rd (G#) is the single note on the G string, 1st fret.' },
  { symbol: 'D', frets: 'xx0232', family: 'Major', tip: 'The 3rd (F#) is on top, on the high e string.' },
  { symbol: 'F', frets: 'xx3211', family: 'Major', tip: 'The small F: a mini-barre on the top two strings.' },
  { symbol: 'Am', frets: 'x02210', family: 'Minor', tip: 'Compare with A: only the B string moves, C# → C (3 → b3).' },
  { symbol: 'Em', frets: '022000', family: 'Minor', tip: 'Lift the G-string finger off E and the 3rd drops to b3.' },
  { symbol: 'Dm', frets: 'xx0231', family: 'Minor', tip: 'Compare with D: the top string drops F# → F.' },
  { symbol: 'C7', frets: 'x32310', family: 'Dominant 7', tip: 'Add the b7 (Bb) on the G string with the pinky.' },
  { symbol: 'A7', frets: 'x02020', family: 'Dominant 7', tip: 'The open G string is the b7.' },
  { symbol: 'G7', frets: '320001', family: 'Dominant 7', tip: 'The top G drops to F, the b7. The B–F tritone wants to resolve to C.' },
  { symbol: 'E7', frets: '020100', family: 'Dominant 7', tip: 'The open D string is the b7.' },
  { symbol: 'D7', frets: 'xx0212', family: 'Dominant 7', tip: 'The b7 (C) is on the B string, 1st fret.' },
  { symbol: 'B7', frets: 'x21202', family: 'Dominant 7', tip: 'The V7 of E minor. The open B is the root.' },
  { symbol: 'Am7', frets: 'x02010', family: 'Minor 7', tip: 'The open G is the b7.' },
  { symbol: 'Em7', frets: '022030', family: 'Minor 7', tip: 'The D on the B string is the b7.' },
  { symbol: 'Dm7', frets: 'xx0211', family: 'Minor 7', tip: 'The C on the B string is the b7; the mini-barre covers it and F.' },
  { symbol: 'Cmaj7', frets: 'x32000', family: 'Major 7', tip: 'Take C and lift the B-string finger: the open B is the 7.' },
  { symbol: 'Fmaj7', frets: 'xx3210', family: 'Major 7', tip: 'Small F with the high e open: E is the 7.' },
  { symbol: 'Amaj7', frets: 'x02120', family: 'Major 7', tip: 'The G string drops a fret from the root A to the 7 (G#).' },
  { symbol: 'Dmaj7', frets: 'xx0222', family: 'Major 7', tip: 'A three-string barre. C# on the B string is the 7.' },
  { symbol: 'Gmaj7', frets: '320002', family: 'Major 7', tip: 'The top G drops to F#, the 7.' },
  { symbol: 'Emaj7', frets: '021100', family: 'Major 7', tip: 'The D string drops to D#, the 7.' },
  { symbol: 'Asus2', frets: 'x02200', family: 'Sus & add', tip: 'No 3rd: the open B is the 2.' },
  { symbol: 'Asus4', frets: 'x02230', family: 'Sus & add', tip: 'The D on the B string is the 4. It wants to fall back to C# (A).' },
  { symbol: 'Dsus2', frets: 'xx0230', family: 'Sus & add', tip: 'The open e is the 2.' },
  { symbol: 'Dsus4', frets: 'xx0233', family: 'Sus & add', tip: 'The G on top is the 4. Alternate with D for the classic hammer-on.' },
  { symbol: 'Esus4', frets: '022200', family: 'Sus & add', tip: 'The A on the G string is the 4.' },
  { symbol: 'Cadd9', frets: 'x32033', family: 'Sus & add', tip: 'The D on the B string is the 9. Ring finger and pinky stay put when you move to G.' },
  { symbol: 'A7sus4', frets: 'x02030', family: 'Sus & add', tip: 'b7 (open G) and 4 (D) with no 3rd.' },
  { symbol: 'G6', frets: '320000', family: 'Colors', tip: 'Open E on top is the 6.' },
  { symbol: 'Fmaj7#11', frets: 'xx3200', family: 'Colors', tip: 'The open B is the #11: the Lydian sound in one easy grip.' },
  { symbol: 'E9', frets: '020102', family: 'Colors', tip: 'F# on top is the 9; the open D is the b7.' },
  { symbol: 'Em9', frets: '022032', family: 'Colors', tip: 'Em7 plus F# on top: the 9.' },
];

export const OPEN_FAMILIES = [...new Set(OPEN_CHORDS.map((o) => o.family))];

export function openShape(o: OpenChord): { chord: Chord; shape: GuitarShape } {
  const c = parseChord(o.symbol);
  const shape = makeShape(c, parseFrets(o.frets), 'Open', 'open');
  if (!shape) throw new Error(`Bad open chord ${o.symbol}`);
  return { chord: c, shape };
}

function parseChord(symbol: string): Chord {
  const m = /^([A-G][b#]?)(.*)$/.exec(symbol)!;
  return makeChord(parseNoteName(m[1])!, m[2]);
}

// ---------------------------------------------------------------------------------------------
// Movable templates: fret offsets per string relative to the root's fret on the root string.

type Off = (number | null)[];

export interface Template {
  suffix: string;
  rootString: number;
  offsets: Off;
  name: string;
}

const o = (s: string): Off => s.split(' ').map((x) => (x === 'x' ? null : parseInt(x, 10)));

/** The five CAGED forms for each quality, as offsets from the root on the root string. */
export const CAGED: Record<string, { form: string; rootString: number; offsets: Off }[]> = {
  '': [
    { form: 'C', rootString: 1, offsets: o('x 0 -1 -3 -2 -3') },
    { form: 'A', rootString: 1, offsets: o('x 0 2 2 2 0') },
    { form: 'G', rootString: 0, offsets: o('0 -1 -3 -3 -3 0') },
    { form: 'E', rootString: 0, offsets: o('0 2 2 1 0 0') },
    { form: 'D', rootString: 2, offsets: o('x x 0 2 3 2') },
  ],
  m: [
    { form: 'C', rootString: 1, offsets: o('x 0 -2 -3 -2 x') },
    { form: 'A', rootString: 1, offsets: o('x 0 2 2 1 0') },
    { form: 'G', rootString: 0, offsets: o('0 -2 -3 -3 0 0') },
    { form: 'E', rootString: 0, offsets: o('0 2 2 0 0 0') },
    { form: 'D', rootString: 2, offsets: o('x x 0 2 3 1') },
  ],
  '7': [
    { form: 'C', rootString: 1, offsets: o('x 0 -1 0 -2 x') },
    { form: 'A', rootString: 1, offsets: o('x 0 2 0 2 0') },
    { form: 'G', rootString: 0, offsets: o('0 -1 -3 -3 -3 -2') },
    { form: 'E', rootString: 0, offsets: o('0 2 0 1 0 0') },
    { form: 'D', rootString: 2, offsets: o('x x 0 2 1 2') },
  ],
  m7: [
    { form: 'C', rootString: 1, offsets: o('x 0 -2 0 1 x') },
    { form: 'A', rootString: 1, offsets: o('x 0 2 0 1 0') },
    { form: 'G', rootString: 0, offsets: o('0 -2 0 -3 x x') },
    { form: 'E', rootString: 0, offsets: o('0 2 0 0 0 0') },
    { form: 'D', rootString: 2, offsets: o('x x 0 2 1 1') },
  ],
  maj7: [
    { form: 'C', rootString: 1, offsets: o('x 0 -1 -3 -3 x') },
    { form: 'A', rootString: 1, offsets: o('x 0 2 1 2 0') },
    { form: 'G', rootString: 0, offsets: o('0 -1 -3 -3 -3 -1') },
    { form: 'E', rootString: 0, offsets: o('0 x 1 1 0 x') },
    { form: 'D', rootString: 2, offsets: o('x x 0 2 2 2') },
  ],
};

export const CAGED_QUALITIES: { suffix: string; name: string }[] = [
  { suffix: '', name: 'Major' },
  { suffix: 'm', name: 'Minor' },
  { suffix: '7', name: 'Dominant 7' },
  { suffix: 'm7', name: 'Minor 7' },
  { suffix: 'maj7', name: 'Major 7' },
];

const T = (suffix: string, rootString: number, offsets: string, name: string): Template => ({
  suffix,
  rootString,
  offsets: o(offsets),
  name,
});

export const TEMPLATES: Template[] = [
  ...Object.entries(CAGED).flatMap(([suffix, forms]) =>
    forms.map((f) => ({ suffix, rootString: f.rootString, offsets: f.offsets, name: `${f.form}-shape` })),
  ),
  // Drop 3, root on the 6th string (the A string is muted).
  T('maj7', 0, '0 x 1 1 0 x', 'Drop 3 · root on 6th'),
  T('m7', 0, '0 x 0 0 0 x', 'Drop 3 · root on 6th'),
  T('7', 0, '0 x 0 1 0 x', 'Drop 3 · root on 6th'),
  T('m7b5', 0, '0 x 0 0 -1 x', 'Drop 3 · root on 6th'),
  T('dim7', 0, '0 x -1 0 -1 x', 'Drop 3 · root on 6th'),
  T('6', 0, '0 x -1 1 0 x', 'Drop 3 · root on 6th'),
  T('m6', 0, '0 x -1 0 0 x', 'Drop 3 · root on 6th'),
  T('7sus4', 0, '0 x 0 2 0 x', 'Drop 3 · root on 6th'),
  T('13', 0, '0 x 0 1 2 x', '1-b7-3-13 · root on 6th'),
  T('7b13', 0, '0 x 0 1 1 x', '1-b7-3-b13 · root on 6th'),
  T('13b9', 0, '0 x 0 1 2 1', 'root on 6th'),
  T('7b9', 0, '0 x 0 1 0 1', 'root on 6th'),
  T('maj9', 0, '0 x 1 1 0 2', 'root on 6th'),
  T('maj7#11', 0, '0 x 1 1 -1 x', 'root on 6th'),
  T('m9', 0, '0 x 0 0 0 2', 'root on 6th'),
  T('m11', 0, '0 x 0 0 -2 x', 'root on 6th'),
  T('13sus4', 0, '0 x 0 2 2 x', 'root on 6th'),
  // Drop 2, root on the 5th string.
  T('maj7', 1, 'x 0 2 1 2 x', 'Drop 2 · root on 5th'),
  T('m7', 1, 'x 0 2 0 1 x', 'Drop 2 · root on 5th'),
  T('7', 1, 'x 0 2 0 2 x', 'Drop 2 · root on 5th'),
  T('m7b5', 1, 'x 0 1 0 1 x', 'Drop 2 · root on 5th'),
  T('dim7', 1, 'x 0 1 -1 1 x', 'Drop 2 · root on 5th'),
  T('6', 1, 'x 0 2 -1 2 x', 'Drop 2 · root on 5th'),
  T('7sus4', 1, 'x 0 2 0 3 x', 'Drop 2 · root on 5th'),
  // Extended grips, root on the 5th string.
  T('7', 1, 'x 0 -1 0 -2 x', '1-3-b7-1 · root on 5th'),
  T('9', 1, 'x 0 -1 0 0 x', '1-3-b7-9 · root on 5th'),
  T('9', 1, 'x 0 -1 0 0 0', '1-3-b7-9-5 · root on 5th'),
  T('13', 1, 'x 0 -1 0 0 2', '1-3-b7-9-13 · root on 5th'),
  T('7b9', 1, 'x 0 -1 0 -1 x', '1-3-b7-b9 · root on 5th'),
  T('7#9', 1, 'x 0 -1 0 1 x', '"Hendrix" 1-3-b7-#9 · root on 5th'),
  T('7#9b13', 1, 'x 0 -1 0 1 1', 'altered 1-3-b7-#9-b13 · root on 5th'),
  T('7#5', 1, 'x 0 -1 0 x 1', '1-3-b7-#5 · root on 5th'),
  T('9sus4', 1, 'x 0 0 0 0 x', '1-4-b7-9 · root on 5th'),
  T('13sus4', 1, 'x 0 0 0 0 2', '1-4-b7-9-13 · root on 5th'),
  T('maj7', 1, 'x 0 -1 1 2 x', '1-3-7-3 · root on 5th'),
  T('maj9', 1, 'x 0 -1 1 0 x', '1-3-7-9 · root on 5th'),
  T('maj9#11', 1, 'x 0 -1 1 0 -1', '1-3-7-9-#11 · root on 5th'),
  T('maj7#11', 1, 'x 0 1 1 2 x', '1-#11-7-3 · root on 5th'),
  T('69', 1, 'x 0 -1 -1 0 0', '1-3-6-9-5 · root on 5th'),
  T('6', 1, 'x 0 -1 -1 -2 x', '1-3-6-1 · root on 5th'),
  T('add9', 1, 'x 0 -1 -3 0 x', '1-3-5-9 · root on 5th'),
  T('m7', 1, 'x 0 -2 0 -2 x', '1-b3-b7-1 · root on 5th'),
  T('m9', 1, 'x 0 -2 0 0 x', '1-b3-b7-9 · root on 5th'),
  T('m11', 1, 'x 0 -2 0 0 -2', '1-b3-b7-9-11 · root on 5th'),
  T('m11', 1, 'x 0 x 0 1 -2', '1-b7-b3-11 · root on 5th'),
  T('m6', 1, 'x 0 -2 -1 -2 x', '1-b3-6-1 · root on 5th'),
  T('m69', 1, 'x 0 -2 -1 0 x', '1-b3-6-9 · root on 5th'),
  T('mmaj9', 1, 'x 0 -2 1 0 x', '1-b3-7-9 · root on 5th'),
  T('7alt', 1, 'x 0 -1 0 1 1', 'altered 1-3-b7-#9-b13 · root on 5th'),
  // Drop 2, root on the 4th string (top four strings).
  T('maj7', 2, 'x x 0 2 2 2', 'Drop 2 · root on 4th'),
  T('m7', 2, 'x x 0 2 1 1', 'Drop 2 · root on 4th'),
  T('7', 2, 'x x 0 2 1 2', 'Drop 2 · root on 4th'),
  T('m7b5', 2, 'x x 0 1 1 1', 'Drop 2 · root on 4th'),
  T('dim7', 2, 'x x 0 1 0 1', 'Drop 2 · root on 4th'),
  T('6', 2, 'x x 0 2 0 2', 'Drop 2 · root on 4th'),
  T('m6', 2, 'x x 0 2 0 1', 'Drop 2 · root on 4th'),
];

/** Place a template for a root, in the lowest position where every fret is on the neck. */
export function placeTemplate(rootPc: number, rootString: number, offsets: Off, minFret = 0): number[] | null {
  let r = minFret + mod12(rootPc - TUNING[rootString] - minFret);
  for (; r <= MAX_FRET + 2; r += 12) {
    if (offsets.every((x) => x === null || r + x >= 0)) return offsets.map((x) => (x === null ? -1 : r + x));
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Finding shapes for any chord.

const pick = (c: Chord, ...ds: Degree[]) => ds.find((d) => has(c, d));
const isExt = (d: Degree) => ['b9', '9', '#9', '11', '#11', 'b13', '13'].includes(d);

/** The tones a grip can't do without: bass, 3rd (or sus), 7th, and an altered 5th. */
function essentials(c: Chord): Set<number> {
  const r = pcOf(c.root);
  const pc = (d: Degree) => mod12(r + DEGREES[d][0]);
  const out = new Set<number>([c.bass ? pcOf(c.bass) : r, r]);
  const third = pick(c, '3', 'b3', '4', '2');
  if (third) out.add(pc(third));
  const seventh = pick(c, '7', 'b7', 'bb7');
  if (seventh) out.add(pc(seventh));
  const altered5 = pick(c, 'b5', '#5');
  if (altered5 && !has(c, '5')) out.add(pc(altered5));
  if (c.suffix === '5') out.add(pc('5'));
  return out;
}

/** Lower is better. */
function scoreShape(c: Chord, frets: number[]): number {
  const r = pcOf(c.root);
  const pcs = new Set(sounding(frets).map((s) => mod12(fretMidi(s, frets[s]))));
  let score = 0;
  // Chords with many tensions (7alt, 13#11) can't keep them all; don't let one grip win just by cramming them in.
  const extCost = c.degrees.filter(isExt).length > 2 ? 1 : 2.5;
  for (const d of c.degrees) {
    if (pcs.has(mod12(r + DEGREES[d][0]))) continue;
    score += isExt(d) ? extCost : d === '5' || d === '1' ? 0.4 : 1.5;
  }
  const n = sounding(frets).length;
  score += Math.max(0, Math.min(4, c.degrees.length) - n) * 1.5;
  score += Math.max(0, n - pcs.size - 1) * 0.15;
  score += Math.max(0, 4 - n) * 0.8;
  const fr = fretted(frets);
  if (fr.length) score += (Math.max(...fr) - Math.min(...fr)) * 0.3;
  score += shapePosition(frets) * 0.03;
  return score;
}

function search(c: Chord): number[][] {
  const r = pcOf(c.root);
  const bassPc = c.bass ? pcOf(c.bass) : r;
  const pcs = new Set(c.degrees.map((d) => mod12(r + DEGREES[d][0])));
  pcs.add(bassPc);
  const need = essentials(c);
  const out: number[][] = [];
  const seen = new Set<string>();
  for (let w = 1; w <= MAX_FRET - 3; w++) {
    const options = (s: number) => {
      const fs: number[] = [];
      if (w <= 3 && pcs.has(mod12(TUNING[s]))) fs.push(0);
      for (let f = w; f <= w + 3; f++) if (pcs.has(mod12(fretMidi(s, f)))) fs.push(f);
      return fs;
    };
    for (let bassS = 0; bassS <= 2; bassS++) {
      for (const bf of options(bassS)) {
        if (mod12(fretMidi(bassS, bf)) !== bassPc) continue;
        // Strings above the bass are a contiguous run; a muted 5th string is allowed over a 6th-string bass.
        const rec = (s: number, cur: number[], skipped: boolean) => {
          const done = () => {
            const frets = [...cur, ...Array(6 - cur.length).fill(-1)];
            const snd = sounding(frets);
            if (snd.length < 3) return;
            const have = new Set(snd.map((x) => mod12(fretMidi(x, frets[x]))));
            for (const p of need) if (!have.has(p)) return;
            if (snd.some((x) => x > bassS && fretMidi(x, frets[x]) <= fretMidi(bassS, bf))) return;
            const fr = fretted(frets);
            if (fr.length && Math.max(...fr) - Math.min(...fr) > 3) return;
            if (!fingering(frets)) return;
            const k = shapeKey(frets);
            if (seen.has(k)) return;
            seen.add(k);
            out.push(frets);
          };
          if (s === 6) return done();
          done();
          for (const f of options(s)) rec(s + 1, [...cur, f], skipped);
          if (bassS === 0 && s === 1 && !skipped) rec(s + 1, [...cur, -1], true);
        };
        rec(bassS + 1, [...Array(bassS).fill(-1), bf], false);
      }
    }
  }
  return out;
}

const shapeCache = new Map<string, GuitarShape[]>();

/** Playable shapes for a chord, best first: open chords and standard grips, then any other good grip found by search. */
export function findShapes(c: Chord, limit = 12, noOpen = false): GuitarShape[] {
  const key = chordSymbol(c) + '|' + limit + '|' + noOpen;
  const hit = shapeCache.get(key);
  if (hit) return hit;
  const r = pcOf(c.root);
  const scored = new Map<string, { shape: GuitarShape; score: number }>();
  const add = (frets: number[], name: string, source: GuitarShape['source'], bonus: number) => {
    const k = shapeKey(frets);
    if (scored.has(k)) return;
    const shape = makeShape(c, frets, name, source);
    if (shape) scored.set(k, { shape, score: scoreShape(c, frets) - bonus });
  };
  if (!c.bass) {
    for (const oc of OPEN_CHORDS) {
      const { chord } = openShape(oc);
      if (pcOf(chord.root) === r && chord.suffix === c.suffix) add(parseFrets(oc.frets), 'Open', 'open', 3);
    }
    for (const t of TEMPLATES.filter((t) => t.suffix === c.suffix)) {
      for (const min of [0, 7]) {
        const frets = placeTemplate(r, t.rootString, t.offsets, min);
        if (frets && Math.max(...frets) <= MAX_FRET + 2) add(frets, t.name, 'template', 2.5);
      }
    }
  }
  const found = search(c)
    .map((f) => ({ f, s: scoreShape(c, f) }))
    .sort((a, b) => a.s - b.s)
    .slice(0, 80);
  for (const { f } of found) add(f, 'Found grip', 'found', 0);
  const all = [...scored.values()];
  const closed = all.filter((x) => !x.shape.frets.includes(0));
  const res = (noOpen && closed.length ? closed : all)
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((x) => x.shape);
  shapeCache.set(key, res);
  return res;
}

/** Choose one shape per chord so the hand stays in one area of the neck (Viterbi, like voiceProgression). */
export function voiceGuitarProgression(
  chords: Chord[],
  opts: { preferOpen?: boolean; noOpen?: boolean; /** Weight on how far the voices move (0.05 = mostly keep position). */ motionWeight?: number } = {},
): GuitarShape[] {
  const cands = chords.map((c) => findShapes(c, 10, opts.noOpen));
  if (!cands.length || cands.some((x) => !x.length)) return cands.map((x) => x[0]);
  const own = (s: GuitarShape, rank: number) => rank * 0.35 + (opts.preferOpen ? shapePosition(s.frets) * 0.25 : 0);
  const move = (a: GuitarShape, b: GuitarShape) =>
    Math.abs(shapePosition(a.frets) - shapePosition(b.frets)) * 0.6 + motionCost(a.midis, b.midis) * (opts.motionWeight ?? 0.05);
  let cost = cands[0].map((s, i) => own(s, i));
  const back: number[][] = [];
  for (let i = 1; i < cands.length; i++) {
    const next: number[] = [];
    const bp: number[] = [];
    cands[i].forEach((v, vi) => {
      let best = Infinity;
      let arg = 0;
      cands[i - 1].forEach((u, j) => {
        const x = cost[j] + move(u, v);
        if (x < best) [best, arg] = [x, j];
      });
      next.push(best + own(v, vi));
      bp.push(arg);
    });
    cost = next;
    back.push(bp);
  }
  let k = cost.indexOf(Math.min(...cost));
  const res: GuitarShape[] = new Array(cands.length);
  for (let i = cands.length - 1; i >= 0; i--) {
    res[i] = cands[i][k];
    if (i > 0) k = back[i - 1][k];
  }
  return res;
}

// ---------------------------------------------------------------------------------------------
// CAGED

export interface CagedForm {
  form: string;
  shape: GuitarShape;
}

/** The five CAGED forms of a chord, in order up the neck. */
export function cagedForms(root: NoteName, suffix: string): CagedForm[] {
  const c = makeChord(root, suffix);
  const r = pcOf(root);
  const forms = CAGED[suffix].map((f) => {
    const frets = placeTemplate(r, f.rootString, f.offsets)!;
    return { form: f.form, frets };
  });
  // Rotate so the chain starts with the form lowest on the neck, then keep each next form above the last.
  const low = (fr: number[]) => Math.min(...fr.filter((x) => x >= 0));
  const startIdx = forms.reduce((best, f, i) => (low(f.frets) < low(forms[best].frets) ? i : best), 0);
  const chain: CagedForm[] = [];
  let prevLow = -1;
  for (let i = 0; i < 5; i++) {
    const f = forms[(startIdx + i) % 5];
    let frets = f.frets;
    while (low(frets) < prevLow) frets = frets.map((x) => (x < 0 ? x : x + 12));
    prevLow = low(frets);
    const shape = makeShape(c, frets, `${f.form}-shape`, 'template');
    if (shape) chain.push({ form: f.form, shape });
  }
  return chain;
}

// ---------------------------------------------------------------------------------------------
// Extension ladders: one grip at a time, each changing as few notes as possible.

export interface Rung {
  suffix: string;
  offsets: Off;
  tip: string;
}

export interface Ladder {
  id: string;
  family: string;
  rootString: number;
  rungs: Rung[];
}

const R = (suffix: string, offsets: string, tip: string): Rung => ({ suffix, offsets: o(offsets), tip });

export const LADDERS: Ladder[] = [
  {
    id: 'dom5',
    family: 'Dominant',
    rootString: 1,
    rungs: [
      R('7', 'x 0 -1 0 -2 x', 'The basic dominant: root, 3rd, b7, root. The 3rd and b7 (the tritone) sit on the D and G strings and never move in this ladder.'),
      R('9', 'x 0 -1 0 0 x', 'Push the top root up a whole step to the 9. The most-used funk and soul grip.'),
      R('13', 'x 0 -1 0 0 2', 'Add the 13 on the high e. 9th and 13th together: the full, bright dominant.'),
      R('7b9', 'x 0 -1 0 -1 x', 'Lower the 9 to b9. Dark and tense, it pulls toward a minor chord (V7b9 → i).'),
      R('7#9', 'x 0 -1 0 1 x', 'Raise the 9 to #9: the "Hendrix chord". The #9 clashes with the 3rd as a blue note.'),
      R('7#9b13', 'x 0 -1 0 1 1', 'Add a b13 on top: the altered sound. Every tension is bent half a step away from the scale.'),
      R('9sus4', 'x 0 0 0 0 x', 'Raise the 3rd to the 4: a suspended dominant, softer than V7 (used a lot in modern jazz and gospel).'),
      R('13sus4', 'x 0 0 0 0 2', 'Add the 13 on top for the full sus sound.'),
    ],
  },
  {
    id: 'maj5',
    family: 'Major',
    rootString: 1,
    rungs: [
      R('maj7', 'x 0 -1 1 2 x', 'Root, 3rd, 7, 3rd. The 7 is a half step under the root, on the G string.'),
      R('maj9', 'x 0 -1 1 0 x', 'Move the top note from the 3rd down to the 9: open and modern.'),
      R('69', 'x 0 -1 -1 0 x', 'Lower the 7 to the 6 for 6/9: no leading tone, so it never sounds like it needs to resolve. Bossa and gospel endings.'),
      R('6', 'x 0 -1 -1 -2 x', 'Play the root on top instead of the 9: a plain 6 chord, the swing-era tonic.'),
      R('maj9#11', 'x 0 -1 1 0 -1', 'Back to maj9 and add the #11 on top: the Lydian color.'),
    ],
  },
  {
    id: 'min5',
    family: 'Minor',
    rootString: 1,
    rungs: [
      R('m7', 'x 0 -2 0 -2 x', 'Root, b3, b7, root. The b3 is on the D string and the b7 on the G string.'),
      R('m9', 'x 0 -2 0 0 x', 'Move the top root up a whole step to the 9: the classic R&B minor.'),
      R('m11', 'x 0 -2 0 0 -2', 'Add the 11 on the high e: wide and modal, the Dorian chord.'),
      R('m6', 'x 0 -2 -1 -2 x', 'Back to the root on top, and the b7 becomes a 6: the minor tonic with a Dorian tint.'),
      R('m69', 'x 0 -2 -1 0 x', 'm6 with the 9 on top.'),
      R('mmaj9', 'x 0 -2 1 0 x', 'Raise the b7 to 7: the dark, cinematic minor-major (melodic minor).'),
    ],
  },
  {
    id: 'dom6',
    family: 'Dominant',
    rootString: 0,
    rungs: [
      R('7', '0 x 0 1 0 x', 'Drop-3 dominant: 1-b7-3-5. The b7 is on the D string and the 3rd on the G string.'),
      R('13', '0 x 0 1 2 x', 'Push the 5th on the B string up to the 13. The jazz-blues dominant.'),
      R('7b13', '0 x 0 1 1 x', 'Only a half step up: the b13, which pulls toward a minor chord.'),
      R('13b9', '0 x 0 1 2 1', 'Back to 13 and add the b9 on top: the "Ray Charles" dominant.'),
      R('7sus4', '0 x 0 2 0 x', 'From 7, raise the 3rd to the 4.'),
      R('13sus4', '0 x 0 2 2 x', 'Sus with the 13: the 4 and 13 a step apart.'),
    ],
  },
  {
    id: 'maj6',
    family: 'Major',
    rootString: 0,
    rungs: [
      R('maj7', '0 x 1 1 0 x', 'Drop-3 maj7: 1-7-3-5.'),
      R('maj9', '0 x 1 1 0 2', 'Add the 9 on the high e.'),
      R('6', '0 x -1 1 0 x', 'Lower the 7 to the 6.'),
      R('maj7#11', '0 x 1 1 -1 x', 'Lower the 5th to the #11: Lydian.'),
    ],
  },
  {
    id: 'min6',
    family: 'Minor',
    rootString: 0,
    rungs: [
      R('m7', '0 x 0 0 0 x', 'Drop-3 m7: 1-b7-b3-5. One finger flat across three strings.'),
      R('m9', '0 x 0 0 0 2', 'Add the 9 on the high e.'),
      R('m11', '0 x 0 0 -2 x', 'Drop the 5th down to the 11.'),
      R('m6', '0 x -1 0 0 x', 'Lower the b7 to the 6.'),
      R('m7b5', '0 x 0 0 -1 x', 'From m7, lower the 5th: half-diminished, the ii of a minor ii–V–i.'),
    ],
  },
];

export interface PlacedRung {
  rung: Rung;
  chord: Chord;
  shape: GuitarShape;
  /** Strings whose note differs from the previous rung. */
  changed: Set<number>;
}

export function placeLadder(root: NoteName, ladder: Ladder): PlacedRung[] {
  const r = pcOf(root);
  // Keep the whole ladder at one root fret, high enough that the lowest offset stays on the neck.
  const minOff = Math.min(...ladder.rungs.flatMap((x) => x.offsets.filter((y): y is number => y !== null)));
  let rootFret = mod12(r - TUNING[ladder.rootString]);
  while (rootFret + minOff < 1) rootFret += 12;
  let prev: number[] | null = null;
  const out: PlacedRung[] = [];
  for (const rung of ladder.rungs) {
    const chord = makeChord(root, rung.suffix);
    const frets = rung.offsets.map((x) => (x === null ? -1 : rootFret + x));
    const shape = makeShape(chord, frets, rung.suffix, 'template')!;
    const changed = new Set(prev ? STRINGS.filter((s) => prev![s] !== frets[s]) : []);
    out.push({ rung, chord, shape, changed });
    prev = frets;
  }
  return out;
}

export const chordFromSymbol = parseChord;
export const ALL_SUFFIXES = Object.keys(CHORD_TYPES);
export { formatName };
