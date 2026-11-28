import { GuitarShape, sounding } from './shapes';

/**
 * A pattern is one bar of hits on a grid. Fingerstyle hits name the picking-hand finger's job:
 *   B = thumb on the bass (the chord's lowest string), A = thumb on the alternate bass (the next string up),
 *   i / m / a = index / middle / ring on the 3rd-highest / 2nd-highest / highest sounding strings.
 * Strum hits: D = down strum, U = up strum (top strings), X = muted "chuck", C = short down-strum on the treble strings.
 */
export type Hit = 'B' | 'A' | 'i' | 'm' | 'a' | 'D' | 'U' | 'X' | 'C';

export interface Pattern {
  id: string;
  name: string;
  kind: 'fingerstyle' | 'strum';
  beats: number;
  /** Grid slots per beat. */
  sub: number;
  /** One entry per slot; empty for a rest. */
  steps: Hit[][];
  about: string;
  bpm: number;
}

const P = (s: string): Hit[][] => s.split(' ').map((x) => (x === '.' ? [] : (x.split('+') as Hit[])));

export const PATTERNS: Pattern[] = [
  {
    id: 'pima',
    name: 'Arpeggio p-i-m-a',
    kind: 'fingerstyle',
    beats: 4,
    sub: 2,
    steps: P('B i m a B i m a'),
    bpm: 80,
    about: 'The basic classical arpeggio: thumb on the bass, then index, middle, ring on the G, B and e strings. Keep each finger on its own string.',
  },
  {
    id: 'pimami',
    name: 'p-i-m-a-m-i',
    kind: 'fingerstyle',
    beats: 4,
    sub: 2,
    steps: P('B i m a m i m i'),
    bpm: 80,
    about: 'Up and back down. Let every note ring into the next, like a harp.',
  },
  {
    id: 'travis',
    name: 'Travis picking',
    kind: 'fingerstyle',
    beats: 4,
    sub: 2,
    steps: P('B+m i A m B i A m'),
    bpm: 90,
    about:
      'The thumb plays steady quarter notes, alternating bass and alternate bass. The fingers fill the off-beats. Learn the thumb alone first until it runs on autopilot, then add the fingers one at a time.',
  },
  {
    id: 'pinch',
    name: 'Folk pinch',
    kind: 'fingerstyle',
    beats: 4,
    sub: 2,
    steps: P('B+a m i m A+a m i m'),
    bpm: 84,
    about: 'Thumb and ring finger "pinch" together on 1 and 3, the middle and index fill in between. The sound of a lot of singer-songwriter playing.',
  },
  {
    id: 'ballad',
    name: 'Ballad 8ths',
    kind: 'fingerstyle',
    beats: 4,
    sub: 2,
    steps: P('B i m i a i m i'),
    bpm: 72,
    about: 'Bass on 1, then the fingers walk up to the top string and back. Slow and even.',
  },
  {
    id: 'waltz',
    name: '3/4 waltz',
    kind: 'fingerstyle',
    beats: 3,
    sub: 1,
    steps: P('B i+m+a i+m+a'),
    bpm: 96,
    about: 'Bass on beat 1, then pluck the three treble strings together on 2 and 3: "oom-pah-pah".',
  },
  {
    id: 'boomchick',
    name: 'Boom-chick',
    kind: 'strum',
    beats: 4,
    sub: 1,
    steps: P('B C A C'),
    bpm: 100,
    about: 'Country / bluegrass rhythm: pick the bass note, strum the treble strings, pick the alternate bass, strum again. The pick does everything.',
  },
  {
    id: 'folkstrum',
    name: 'D - DU - UDU',
    kind: 'strum',
    beats: 4,
    sub: 2,
    steps: P('D . D U . U D U'),
    bpm: 90,
    about:
      'The most common pop/folk strum. Keep your arm moving down-up on every 8th note the whole time; on the rests just miss the strings. The missed down-stroke on beat 3 is what gives it the swing.',
  },
  {
    id: 'eighths',
    name: 'Straight 8ths',
    kind: 'strum',
    beats: 4,
    sub: 2,
    steps: P('D U D U D U D U'),
    bpm: 90,
    about: 'Down on the beat, up on the "and". Accent the downbeats. The foundation for every other strum.',
  },
  {
    id: 'chuck',
    name: 'Backbeat chuck',
    kind: 'strum',
    beats: 4,
    sub: 2,
    steps: P('D . X U D U X U'),
    bpm: 96,
    about: 'Mute the strings with the side of your strumming hand on 2 and 4 for a percussive "chuck" on the backbeat. Funk, reggae, acoustic pop.',
  },
];

export const patternById = (id: string) => PATTERNS.find((p) => p.id === id)!;

export interface Pluck {
  string: number;
  midi: number;
  /** Seconds of offset within the slot (for strums). */
  offset: number;
  velocity: number;
  dur: number;
}

/** The strings a hit plays on a given shape. */
export function hitStrings(shape: GuitarShape, hit: Hit): number[] {
  const snd = sounding(shape.frets);
  const bass = snd[0];
  const alt = snd[1] ?? bass;
  const treble = snd.slice(-3);
  while (treble.length < 3) treble.unshift(treble[0]);
  switch (hit) {
    case 'B':
      return [bass];
    case 'A':
      return [alt];
    case 'i':
      return [treble[0]];
    case 'm':
      return [treble[1]];
    case 'a':
      return [treble[2]];
    case 'D':
    case 'X':
      return snd;
    case 'U':
      return snd.slice(-4).reverse();
    case 'C':
      return snd.slice(-4);
  }
}

/** Turn one grid slot into individual plucks. */
export function slotPlucks(shape: GuitarShape, hits: Hit[], slotSec: number): Pluck[] {
  const out: Pluck[] = [];
  const midiOf = (s: number) => shape.midis[sounding(shape.frets).indexOf(s)];
  for (const h of hits) {
    const strings = hitStrings(shape, h);
    const strum = ['D', 'U', 'X', 'C'].includes(h);
    const spread = h === 'X' ? 0.006 : 0.014;
    strings.forEach((s, k) =>
      out.push({
        string: s,
        midi: midiOf(s),
        offset: strum ? k * spread : 0,
        velocity: h === 'X' ? 0.35 : h === 'U' ? 0.55 : h === 'B' || h === 'A' ? 0.85 : 0.7,
        dur: h === 'X' ? 0.05 : strum ? slotSec * 3 : slotSec * 4,
      }),
    );
  }
  return out;
}

/** "p", "i", "↓", etc. for the grid display. */
export function hitSymbol(h: Hit): string {
  return { B: 'p', A: 'p', i: 'i', m: 'm', a: 'a', D: '↓', U: '↑', X: '✕', C: '↓' }[h];
}
