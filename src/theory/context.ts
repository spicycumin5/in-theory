import { Chord, DEGREES, degreeNote, parseChordSymbol } from './chords';
import { mod12, parseNoteName, pcOf, spelledMidiName } from './notes';
import { stackTones } from './inversions';
import { transposeProgression } from './progressions';
import { Voicing, voiceProgression } from './voicings';

/** What a chord is doing in the progression. */
export type Role = 'home' | 'passing' | 'neighbor' | 'approach' | 'predominant' | 'dominant' | 'suspension' | 'pedal';

export const ROLE_NAMES: Record<Role, string> = {
  home: 'Home',
  passing: 'Passing',
  neighbor: 'Neighbor',
  approach: 'Approach',
  predominant: 'Pre-dominant',
  dominant: 'Dominant',
  suspension: 'Suspension',
  pedal: 'Over a pedal',
};

export interface LessonStep {
  symbol: string;
  role: Role;
  note: string;
}

export interface Lesson {
  id: string;
  group: string;
  title: string;
  about: string;
  /** What to listen for. */
  listen: string;
  /** Written in C; transposed to the chosen key. */
  steps: LessonStep[];
  bpm: number;
}

const S = (symbol: string, role: Role, note: string): LessonStep => ({ symbol, role, note });

export const LESSONS: Lesson[] = [
  {
    id: 'smooth',
    group: 'Voice leading',
    title: 'Hold common tones, step the rest',
    about:
      'The two rules behind almost all smooth harmony: if the next chord shares a note, keep it in the same voice; every other voice moves to the nearest note of the new chord. Flip the voicing switch to "Root-position blocks" to hear the same chords jump around.',
    listen: 'In the voice-led version the top voice barely moves, and the chords feel connected rather than stacked.',
    bpm: 66,
    steps: [
      S('C', 'home', 'The tonic. Every voice starts somewhere close together.'),
      S('Am', 'home', 'Am shares C and E with C, so only one voice moves: G steps up to A.'),
      S('F', 'predominant', 'F shares A and C with Am. Again one voice moves: E steps up to F.'),
      S('G', 'dominant', 'G shares nothing with F, so every upper voice moves by step, down, against the bass moving up. That is contrary motion.'),
      S('C', 'home', 'B (the leading tone) rises to C, and F falls to E. Those two half steps are what make a cadence sound final.'),
    ],
  },
  {
    id: 'guide',
    group: 'Voice leading',
    title: 'Guide-tone lines in ii–V–I',
    about:
      "In 7th chords the 3rd and 7th define the chord. Through a ii–V–I the 7th of each chord falls a half step to become the 3rd of the next, while the other guide tone holds. Two slow lines carry the whole progression, which is why jazz players' left hands barely move.",
    listen: 'Follow the voice that goes C → B (7th of Dm7 → 3rd of G7) and then F → E (7th of G7 → 3rd of Cmaj7).',
    bpm: 60,
    steps: [
      S('Dm7', 'predominant', 'Guide tones: F (b3) and C (b7).'),
      S('G7', 'dominant', 'C falls to B (now the 3rd); F holds and becomes the b7. The F–B tritone is the tension.'),
      S('Cmaj7', 'home', 'F falls to E (the 3rd); B holds and becomes the maj7. The tritone resolves.'),
    ],
  },
  {
    id: 'passdim',
    group: 'Passing chords',
    title: 'Passing diminished chord',
    about:
      'A diminished 7th slipped between two chords a whole step apart fills the gap with a chromatic bass line. It works because C#°7 is really A7b9 without its root: a dominant pointing at Dm.',
    listen: 'The bass walks C → C# → D. Over it, most voices just shift by a half step.',
    bpm: 72,
    steps: [
      S('C', 'home', 'Tonic.'),
      S('C#dim7', 'passing', 'Passing chord. The bass rises a half step; C#°7 = A7b9 without the A, the V of Dm.'),
      S('Dm7', 'predominant', 'Arrival. C# resolves up to D, and the diminished chord’s other notes fall into Dm7.'),
      S('G7', 'dominant', 'A normal ii–V from here.'),
      S('C', 'home', 'Home.'),
    ],
  },
  {
    id: 'walkup',
    group: 'Passing chords',
    title: 'Walking up with a #iv°7',
    about:
      'Same trick, one step higher: IV – #iv°7 – I/G. The bass climbs F → F# → G, and landing on the 2nd-inversion tonic (C/G) keeps the bass moving up instead of jumping back down to C.',
    listen: 'A rising bass line under a chord progression that feels like it is lifting.',
    bpm: 72,
    steps: [
      S('F', 'predominant', 'IV.'),
      S('F#dim7', 'passing', 'Passing diminished: the bass rises chromatically from F to G.'),
      S('C/G', 'home', 'Tonic in 2nd inversion: the 5th is in the bass, so the line keeps climbing.'),
      S('A7', 'approach', 'V7 of the next chord (Dm). C# rises to D.'),
      S('Dm7', 'predominant', 'ii.'),
      S('G7', 'dominant', 'V.'),
      S('C', 'home', 'I.'),
    ],
  },
  {
    id: 'walkdown',
    group: 'Bass lines',
    title: 'A stepwise bass with inversions',
    about:
      'Played in root position these chords make the bass jump around. With inversions the bass walks straight down the scale, C B A G F E D, and the chords above barely change shape. Slash chords are just inversions written out.',
    listen: 'Only the bass line: it moves like a melody, one step at a time.',
    bpm: 72,
    steps: [
      S('C', 'home', 'Root position.'),
      S('G/B', 'passing', 'G in 1st inversion: B in the bass connects C to A.'),
      S('Am', 'home', 'The relative minor.'),
      S('C/G', 'passing', 'C in 2nd inversion: a passing 6/4, there for the bass note G.'),
      S('F', 'predominant', 'IV.'),
      S('C/E', 'passing', 'C in 1st inversion: E connects F to D.'),
      S('Dm7', 'predominant', 'ii7.'),
      S('G7', 'dominant', 'V7.'),
      S('C', 'home', 'Home.'),
    ],
  },
  {
    id: 'cliche-minor',
    group: 'Bass lines',
    title: 'Minor line cliché',
    about:
      'Hold a minor chord and move just one inner voice down chromatically: A → G# → G → F#. Each step gets its own chord symbol, but really it is one chord with a moving line inside it.',
    listen: 'The descending inner line; every other note stays put.',
    bpm: 66,
    steps: [
      S('Am', 'home', 'The line starts on the root, A.'),
      S('AmMaj7', 'passing', 'A drops to G#, the major 7th: tense and cinematic.'),
      S('Am7', 'passing', 'G# drops to G, the b7.'),
      S('Am6', 'passing', 'G drops to F#, the 6th (the Dorian sound).'),
    ],
  },
  {
    id: 'cliche-major',
    group: 'Bass lines',
    title: 'Major line cliché',
    about: 'The major version moves the 5th up instead: G → G# → A → Bb, and the Bb pulls the chord into its IV.',
    listen: 'The rising inner line, and how C7 suddenly wants to go to F.',
    bpm: 72,
    steps: [
      S('C', 'home', 'The line starts on the 5th, G.'),
      S('Caug', 'passing', 'G rises to G#: the augmented chord.'),
      S('C6', 'passing', 'G# rises to A, the 6th.'),
      S('C7', 'approach', 'A rises to Bb, the b7. Now C7 is the V of F.'),
      S('F', 'predominant', 'Bb falls to A, E rises to F: resolved.'),
    ],
  },
  {
    id: 'neighbor',
    group: 'Embellishing chords',
    title: 'Neighbor chords over a pedal',
    about:
      'Keep the bass on the tonic (a pedal) and let the upper voices step to another chord and back. The chord in the middle is a neighbor chord: color, not a change of harmony. Gospel, rock and folk use this constantly.',
    listen: 'The bass never moves; the upper voices rock up a step and back.',
    bpm: 72,
    steps: [
      S('C', 'home', 'Tonic.'),
      S('F/C', 'neighbor', 'E steps up to F and G up to A while C holds: IV over the tonic pedal.'),
      S('C', 'home', 'Back home.'),
      S('Fm/C', 'neighbor', 'Same move, but A becomes Ab: the minor iv borrowed from C minor.'),
      S('C', 'home', 'Ab sinks back to G. That half step down is the bittersweet sound.'),
    ],
  },
  {
    id: 'cad64',
    group: 'Embellishing chords',
    title: 'The cadential 6/4',
    about:
      'C/G before G7 looks like a C chord, but it works as a G chord with two suspended notes on top: C and E sit a step above B and D and then fall onto them. The bass stays on G the whole time.',
    listen: 'The bass holds G while the top voices sigh down a step into G7.',
    bpm: 60,
    steps: [
      S('F', 'predominant', 'Pre-dominant.'),
      S('C/G', 'suspension', 'Cadential 6/4: G in the bass with C and E as suspensions (the 4th and 6th above G).'),
      S('G7', 'dominant', 'C falls to B and E falls to D (or F): the suspensions resolve.'),
      S('C', 'home', 'Cadence.'),
    ],
  },
  {
    id: 'secdom',
    group: 'Approach chords',
    title: 'Approach chords (secondary dominants)',
    about:
      'Turn the chord before a target into its dominant. Each dominant brings in a new leading tone (C# in A7, F# in D7) that rises a half step to the next root, so every chord pulls into the next.',
    listen: 'The chromatic notes (C#, then F#) rising into the next chord.',
    bpm: 72,
    steps: [
      S('C', 'home', 'Tonic.'),
      S('A7', 'approach', 'V7 of Dm: C# is the leading tone to D.'),
      S('Dm7', 'predominant', 'Target. C# has risen to D.'),
      S('D7', 'approach', 'Dm7 becomes D7: F rises to F#, the leading tone to G.'),
      S('G7', 'dominant', 'F# has risen to G.'),
      S('C', 'home', 'Home.'),
    ],
  },
  {
    id: 'tritone',
    group: 'Approach chords',
    title: 'Chromatic bass with a tritone sub',
    about:
      'Db7 shares its tritone (F and Cb = B) with G7, so it can replace G7. The guide tones stay the same while the bass slides down a half step: D → Db → C.',
    listen: 'The bass sliding down by half steps; the inner voices hardly change.',
    bpm: 60,
    steps: [
      S('Dm7', 'predominant', 'ii7.'),
      S('Db7', 'dominant', 'Tritone substitute for G7. Same F and B (Cb), but the bass falls a half step.'),
      S('Cmaj7', 'home', 'The bass lands a half step lower again, on C.'),
    ],
  },
];

export const LESSON_GROUPS = [...new Set(LESSONS.map((l) => l.group))];

/** The lesson's chords in a key. */
export function lessonChords(lesson: Lesson, key: string): Chord[] {
  const C = parseNoteName('C')!;
  const chords = lesson.steps.map((s) => {
    const c = parseChordSymbol(s.symbol);
    if (!c) throw new Error(`Bad chord ${s.symbol} in ${lesson.id}`);
    return c;
  });
  return transposeProgression(chords, C, parseNoteName(key)!);
}

/**
 * Re-place the bass notes so the bass line itself moves as little as possible (Viterbi over the octave
 * choices in the bass range). Without this a stepwise line like C–B–A can jump up an octave at the range edge.
 */
export function smoothBass(voicings: Voicing[], lo = 36, hi = 55): Voicing[] {
  const opts = voicings.map((v) => {
    const b = v.notes.find((n) => n.isBass);
    if (!b) return [];
    const top = Math.min(hi, Math.min(...v.notes.filter((n) => !n.isBass).map((n) => n.midi), 999) - 1);
    const out: number[] = [];
    for (let m = lo; m <= top; m++) if (mod12(m) === mod12(b.midi)) out.push(m);
    return out.length ? out : [b.midi];
  });
  if (opts.some((o) => !o.length)) return voicings;
  let cost = opts[0].map((m) => Math.abs(m - 45) * 0.05);
  const back: number[][] = [];
  for (let i = 1; i < opts.length; i++) {
    const bp: number[] = [];
    cost = opts[i].map((m) => {
      let best = Infinity;
      let arg = 0;
      opts[i - 1].forEach((p, j) => {
        const c = cost[j] + Math.abs(m - p);
        if (c < best) [best, arg] = [c, j];
      });
      bp.push(arg);
      return best;
    });
    back.push(bp);
  }
  let k = cost.indexOf(Math.min(...cost));
  const chosen: number[] = new Array(opts.length);
  for (let i = opts.length - 1; i >= 0; i--) {
    chosen[i] = opts[i][k];
    if (i > 0) k = back[i - 1][k];
  }
  return voicings.map((v, i) => ({
    ...v,
    notes: v.notes
      .map((n) => (n.isBass ? { ...n, midi: chosen[i], name: n.name.replace(/-?\d+$/, String(Math.floor(chosen[i] / 12) - 1)) } : n))
      .sort((a, b) => a.midi - b.midi),
  }));
}

/** Smooth, voice-led close position with the bass note (or slash bass) in the left hand. */
export const voiceLed = (chords: Chord[]) => smoothBass(voiceProgression(chords, 'close', { bassRoot: true }));

/** Every chord in root position at the same register: the "before" picture. */
export function blockVoicings(chords: Chord[]): Voicing[] {
  return smoothBass(chords.map((c) => {
    const bassName = c.bass ?? c.root;
    let bass = 36;
    while (mod12(bass) !== pcOf(bassName)) bass++;
    const rpc = pcOf(c.root);
    let m = 55;
    while (mod12(m) !== rpc) m++;
    const tones = stackTones(c).slice(0, 4);
    const notes = tones.map((d) => {
      while (mod12(m) !== mod12(rpc + DEGREES[d][0])) m++;
      const midi = m;
      m++;
      return { midi, label: d as string, name: spelledMidiName(midi, degreeNote(c, d)), hand: 'R' as const, isBass: false };
    });
    return {
      variant: 'root position',
      notes: [{ midi: bass, label: 'R', name: spelledMidiName(bass, bassName), hand: 'L' as const, isBass: true }, ...notes],
    };
  }));
}
