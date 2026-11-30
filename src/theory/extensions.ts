import { Chord, DEGREES, Degree, degreeNote, parseChordSymbol } from './chords';
import { formatName, mod12, parseNoteName, pcOf, spelledMidiName } from './notes';
import { transposeProgression } from './progressions';
import { VoicedNote, Voicing, voiceProgression } from './voicings';
import { smoothBass } from './context';

// Lessons on chord extensions and alterations: what each number means, which tensions belong to which chord,
// and when to raise or lower them.

export interface ExtStep {
  symbol: string;
  note: string;
  /** A short progression that uses this chord, with the chord in [brackets]. Written in the lesson's key/root. */
  ctx?: string;
  /** What to hear in the context progression. */
  ctxNote?: string;
}

export interface ExtLesson {
  id: string;
  group: string;
  title: string;
  about: string;
  /** The rule of thumb this lesson teaches. */
  rule: string;
  /** Written on (or in) C; transposed to the chosen root. */
  steps: ExtStep[];
}

const S = (symbol: string, note: string, ctx?: string, ctxNote?: string): ExtStep => ({ symbol, note, ctx, ctxNote });

export const EXT_LESSONS: ExtLesson[] = [
  // ------------------------------------------------------------------ Basics
  {
    id: 'numbers',
    group: 'The basics',
    title: 'What the numbers mean',
    about:
      'Chords are built by stacking 3rds: 1-3-5 is a triad, add another 3rd and you get the 7th, then the 9th, 11th and 13th. Those upper numbers are the same notes as 2, 4 and 6, an octave higher. After the 13th the next 3rd is the root again, so there is nothing above 13.',
    rule: 'A big number implies the 7th: C9 has a b7 and a 9, C13 has a b7, (usually) a 9, and a 13. Without a 7th the chord is an "add" or "6" chord instead. The 11th is normally left out of a chord with a major 3rd (see the dominant lessons).',
    steps: [
      S('C', 'The triad: root, 3rd, 5th. Every chord symbol starts from this.'),
      S('C7', 'Add a 3rd above the 5th: Bb, the b7. A plain "7" in a chord symbol always means the flat 7th (a dominant 7th chord).', 'Gm7 [C7] F', 'C7 wants to resolve down a 5th to F.'),
      S('C9', 'Another 3rd up: D, the 9th. It is the 2nd an octave higher. "9" means the 7th is there too.', 'Gm9 [C9] Fmaj7'),
      S('C13', 'Skip the 11 (F would clash with E) and stack the 13th: A, the 6th an octave higher. A typical C13 voicing is just C-E-Bb-D-A or even C-Bb-E-A.', 'Gm9 [C13] Fmaj9', 'The 13th (A) holds over into Fmaj9, where it becomes the 3rd.'),
    ],
  },
  {
    id: 'added',
    group: 'The basics',
    title: 'Added-note chords: 6, add9, 6/9, sus',
    about:
      'Some chords add color without a 7th. They are lighter and more "pop" or "folk" than 7th chords, and they are stable, so they make good final chords.',
    rule: 'No 7th? Then 6 (not 13), add9 (not 9). "sus" means the 3rd is replaced: sus2 uses the 2nd, sus4 the 4th. Keep the 3rd and add the 2nd and it is an add9 instead.',
    steps: [
      S('C6', 'Triad plus the 6th (A). A smooth, vintage tonic: it has the color of a 7th chord without the pull. C6 has the same notes as Am7 with C in the bass.', 'Dm7 G7 [C6]'),
      S('Cadd9', 'Triad plus the 9th (D), no 7th. Bright and open; the 9 rubs gently against the 3rd. Everywhere in pop and worship music.', 'Am7 F [Cadd9]'),
      S('C6/9', 'Triad plus both 6 and 9: C-D-E-G-A, the whole major pentatonic scale. The classic jazz final chord, because it has no maj7 to clash with a melody on C.', 'Dm9 G13 [C6/9]', 'The ending sounds finished but not plain.'),
      S('Csus2', 'The 3rd is gone and the 2nd takes its place: C-D-G. Neither major nor minor; airy.', '[Csus2] C Fsus2 F'),
      S('Csus4', 'The 3rd is replaced by the 4th: C-F-G. The 4th wants to fall to the 3rd, so sus4 usually resolves.', '[Csus4] C', 'F falls a half step to E: the classic suspension.'),
      S('C5', 'Only root and 5th: the power chord. No 3rd, so it fits major or minor. Rock guitar is built on it.'),
    ],
  },

  // ------------------------------------------------------------------ Major
  {
    id: 'major',
    group: 'Major chords',
    title: 'maj7, maj9, maj13 and #11',
    about:
      'Major 7th chords use the natural 7th, a half step under the root. Above them, the 9th and 13th come straight from the major scale. The 11th is the exception.',
    rule: 'Over a major 3rd, a natural 11 (F over E) is an "avoid note": it sits a half step (b9) above the 3rd and sounds like a wrong note. Raise it to #11 (F#) and it becomes the bright Lydian sound. That is why you see maj7#11 but almost never maj11.',
    steps: [
      S('Cmaj7', 'The natural 7th (B). Dreamy and stable: the I and IV chord in a major key.', 'Dm7 G7 [Cmaj7]'),
      S('Cmaj9', 'Add the 9th (D). The most common jazz and R&B major chord. Often voiced without the root: E-G-B-D (an Em7 on top of C).', 'Dm9 G13 [Cmaj9]'),
      S('Cmaj13', 'Add the 13th (A). In practice the 5th and 11th are left out: C-E-B-D-A.', 'Dm9 G13 [Cmaj13]'),
      S('Cmaj7#11', 'F# instead of F: the Lydian sound. In a major key it belongs naturally on the IV chord (Fmaj7#11 in C uses only white keys), and it is the sound of a lot of film and fusion music.', 'Gmaj9 [Cmaj7#11] Gmaj9', 'C as the IV chord of G: its #11 (F#) is just the leading tone of G.'),
      S('Cmaj9#11', 'Add the 9th as well. A D major triad on top of the shell: an upper-structure II triad.', 'Gmaj9 [Cmaj9#11] Gmaj9'),
      S('Cmaj13#11', 'Everything from the Lydian scale except the 4th. The full "floating" sound.'),
      S('Cmaj7#5', 'Raise the 5th (G#): maj7#5, also written +maj7. Mysterious and unresolved. It comes from melodic minor (the III chord), and works as a passing color between Cmaj7 and C6.', 'Cmaj7 [Cmaj7#5] C6', 'The inner line G → G# → A.'),
    ],
  },

  // ------------------------------------------------------------------ Minor
  {
    id: 'minor',
    group: 'Minor chords',
    title: 'm7, m9, m11, m13',
    about:
      'Minor 7th chords stack a flat 3rd and a flat 7th. Unlike major chords, they welcome the 11th: F over Eb is a whole step, not a half step, so it doesn\'t clash.',
    rule: 'm9 and m11 are safe on almost any minor 7th chord. The 13th depends on the scale: a natural 13 (A over Cm) is the Dorian sound and belongs on ii chords (Dm13 in C). On a vi chord (Am in C) the 13th would be flat (F), a half step above the 5th, so leave it out and use m9 or m11 instead.',
    steps: [
      S('Cm7', 'Root, b3, 5, b7. The ii chord in a major key, and the i chord in Dorian or blues-based tunes.', '[Cm7] F7 Bbmaj7', 'Cm7 as the ii chord in Bb.'),
      S('Cm9', 'Add the 9th (D). Warm and smooth: the neo-soul minor chord. Without the root it is an Ebmaj7: Eb-G-Bb-D.', '[Cm9] F13 Bbmaj9'),
      S('Cm11', 'Add the 11th (F). Open and modal, as in "So What" voicings (stacked 4ths). On guitar and piano the 5th is often dropped.', '[Cm11] F13 Bbmaj9'),
      S('Cm13', 'The natural 13 (A): the Dorian color. Use it on ii chords and in Dorian vamps, not on a vi chord.', '[Cm13] F13 Bbmaj9', 'A (13 of Cm) holds into F13, where it is the 3rd.'),
    ],
  },
  {
    id: 'minor-tonic',
    group: 'Minor chords',
    title: 'Minor tonic: m6, m6/9, m(maj7)',
    about:
      'A minor chord that is home (the i chord in a minor key) is usually not a m7. The b7 makes it sound like a ii chord that wants to move. Jazz players use the 6th and the major 7th from melodic minor instead.',
    rule: 'Minor i chord → m6, m6/9 or m(maj7). Minor ii chord → m7, m9, m11. The natural 6 in Cm6 (A) is the note that separates melodic minor from natural minor.',
    steps: [
      S('Cm6', 'Root, b3, 5, 6. Dark but settled: the classic minor tonic in jazz and bossa nova. Same notes as Am7b5 with C in the bass.', 'Dm7b5 G7b9 [Cm6]'),
      S('Cm6/9', 'Add the 9th (D). Rich and final.', 'Dm7b5 G7b9 [Cm6/9]'),
      S('Cm(maj7)', 'Minor triad with a major 7th (B): the "spy movie" or film-noir chord. Tense, but it is still a tonic.', 'Dm7b5 G7alt [Cm(maj7)]', 'B, the leading tone of G7, stays in the final chord.'),
      S('Cm(maj9)', 'Add the 9th. A lush, unresolved tonic for the end of a minor ballad.', 'Dm7b5 G7alt [Cm(maj9)]'),
    ],
  },
  {
    id: 'dim',
    group: 'Minor chords',
    title: 'Half-diminished and diminished',
    about:
      'Flatten the 5th of a minor chord and you get the diminished family. With a b7 it is half-diminished (ø7, also written m7b5); with a double-flat 7th (bb7, same key as the 6th) it is fully diminished (°7).',
    rule: 'ø7 is the ii chord of a minor key. Its natural 9th would come from the key as a b9 (Db over C), a half step above the root, so a plain ø7 or ø11 is safest. A natural 9 (ø9, from melodic minor) is a richer choice. On °7 every note is a minor 3rd apart, so any note a whole step above a chord tone works as a tension.',
    steps: [
      S('Cdim', 'Root, b3, b5: two stacked minor 3rds. Tense and unstable.'),
      S('Cm7b5', 'Add the b7 (Bb): half-diminished, Cø7. The ii chord in Bb minor.', '[Cm7b5] F7b9 Bbm6', 'A ii–V–i in minor: each chord darker than its major-key version.'),
      S('Cø11', 'Add the 11th (F). The 11 is a whole step above the b3, so it never clashes.', '[Cø11] F7b9 Bbm6'),
      S('Cø9', 'Add the natural 9th (D). Locrian #2: brighter than the key\'s own b9, and a favorite of modern jazz players.', '[Cø9] F7alt Bbm(maj7)'),
      S('Cdim7', 'Root, b3, b5, bb7 (A): four minor 3rds that divide the octave evenly. It works as a passing chord or, as here, a common-tone diminished chord that decorates the chord on the same root.', 'Cmaj7 [Cdim7] Cmaj7', 'C stays put while the other three notes move up and back by half steps.'),
    ],
  },

  // ------------------------------------------------------------------ Dominant
  {
    id: 'dominant',
    group: 'Dominant chords',
    title: '7, 9, 13 and sus',
    about:
      'A dominant 7th has a major 3rd and a flat 7th. Those two notes form a tritone, the tension that wants to resolve. The unaltered extensions (9, 13) come from the Mixolydian scale.',
    rule: 'Over a dominant with a 3rd, the 11 is an avoid note (F over E again). If you want the 11th, drop the 3rd: that is a sus chord. A chord written "C11" almost always means C9sus4. The natural 9 and 13 suit a dominant that resolves to a major chord.',
    steps: [
      S('C7', 'Root, 3, 5, b7. The blues chord and the V chord.', 'Gm7 [C7] Fmaj7'),
      S('C9', 'Add the 9th. Funkier and smoother than a plain 7: the James Brown chord.', 'Gm9 [C9] Fmaj9'),
      S('C13', 'Add the 13th (the 5th and 11th are usually left out). The standard jazz V chord.', 'Gm9 [C13] Fmaj9'),
      S('C7sus4', 'The 4th (F) replaces the 3rd. The tritone is gone, so the chord floats instead of pulling. Often resolves to C7.', '[C7sus4] C7 Fmaj7', 'F falls to E: the sus resolves, then the dominant resolves.'),
      S('C9sus4', 'Add the 9th: the "C11" chord, which is really a Bb triad over C. A gospel and modern-jazz staple, and the whole harmony of many modal tunes.', 'Gm7/C [C9sus4] Fmaj9'),
      S('C13sus4', 'Add the 13th as well. Open and unresolved.'),
      S('C7sus4b9', 'sus4 with a b9 (Db): the "Phrygian" sus chord. Dark and exotic; a modal V chord in minor keys.', '[C7sus4b9] C7b9 Fm6'),
    ],
  },
  {
    id: 'lydian-dom',
    group: 'Dominant chords',
    title: '#11 on dominants (Lydian dominant)',
    about:
      'Raising the 11th of a dominant chord removes the clash with the 3rd: 7#11 and 13#11 sound bright, open and a bit "Brazilian". The scale is Lydian dominant (the 4th mode of melodic minor).',
    rule: 'Use #11 on dominants that do not resolve down a 5th: tritone substitutes, the bVII7 of a backdoor ii–V, the II7 in a major key, and IV7 in a blues. A dominant that resolves down a 5th normally takes natural 9/13 or altered tensions instead.',
    steps: [
      S('C7#11', 'b7 plus F#: the Lydian dominant sound.', 'Bbmaj7 [C7#11] Cm7 F7 Bbmaj7', 'C7 as the II7 in Bb (the "Take the A Train" move): it doesn\'t resolve to F, so the #11 fits.'),
      S('C9#11', 'Add the 9th. A D major triad over C7: an upper-structure II triad.', 'Gm7 [C9#11] Dmaj7', 'Backdoor ii–V: C7 is bVII7 of D.'),
      S('C13#11', 'Add the 13th as well. The full Lydian dominant chord, with a very open sound.', '[C13#11] Bmaj7', 'Tritone substitution: C7 replaces F#7 and slides down a half step to B.'),
    ],
  },
  {
    id: 'altered',
    group: 'Dominant chords',
    title: 'Altered tensions: b9, #9, b13, alt',
    about:
      'On a dominant chord you can flatten or sharpen the 9th, and flatten the 13th. These "altered" tensions add pull toward the next chord, because each one is a half step away from a note of the chord it resolves to.',
    rule: 'Pick tensions from the key you resolve to. Resolving to a minor chord, use b9 and b13 (C7 → Fm: Db and Ab are notes of F minor). Resolving to major, natural 9 and 13 (or any alteration for extra tension). #9 with a plain 5th is the bluesy "Hendrix chord". Don\'t combine 9 with b9, or 13 with b13, in one voicing.',
    steps: [
      S('C7b9', 'b9 (Db): a half step above the root. The standard dominant in minor keys: Db falls to C, the 5th of Fm.', 'Gm7b5 [C7b9] Fm6', 'Db falls a half step to C.'),
      S('C7b9b13', 'b9 and b13 (Db and Ab): the full minor-key dominant, from F harmonic minor (Phrygian dominant).', 'Gm7b5 [C7b9b13] Fm6', 'Ab holds into Fm, where it is the b3.'),
      S('C13b9', 'b9 with a natural 13 (A). This is the diminished-scale (half-whole) sound: tense but bright, and it resolves well to major.', 'Gm7 [C13b9] Fmaj9'),
      S('C7#9', '#9 (D#, the b3 played over a major 3rd). Raw and bluesy: it does not need to resolve. Funk and rock use it as a tonic.', '[C7#9] F7 [C7#9]'),
      S('C7#9b13', '#9 and b13: dark and modern; strong pull to a minor or major target.', 'Gm7b5 [C7#9b13] Fm9'),
      S('C7b13', 'b13 (Ab) with a natural 9: Mixolydian b6. A softer altered sound.', 'Gm7 [C7b13] Fm7'),
      S('C7alt', 'Everything altered: b9, #9, #11 (= b5) and b13, with no natural 5th or 9th. The altered scale, i.e. melodic minor starting a half step above the root. Maximum tension, and it resolves to major or minor.', 'Gm7 [C7alt] Fmaj7', 'Every altered note falls or rises a half step into Fmaj7.'),
    ],
  },
  {
    id: 'b5-vs-11',
    group: 'Dominant chords',
    title: 'b5 vs #11, #5 vs b13',
    about:
      'Yes, b5 is a thing, and so is #5. They are the same keys as #11 and b13. The difference is what the chord keeps: an altered 5th replaces the natural 5th, while #11 and b13 are tensions added on top, so the 5th can stay.',
    rule: 'Write b5 or #5 when the 5th itself is altered (the chord has no natural 5th). Write #11 or b13 when it is a color above a chord that still has its 5th. 7b5 and 7#5 point to the whole-tone scale; 7#11 to Lydian dominant; 7b13 to Mixolydian b6 or altered.',
    steps: [
      S('C7b5', 'The 5th itself is lowered (Gb): no G in the chord. Its notes C-E-Gb-Bb are also the notes of Gb7b5, a tritone away, which makes it a natural tritone substitute.', 'Gm7 [C7b5] Fmaj7'),
      S('C7#11', 'Compare: the 5th (G) stays and F# sits on top. Same key, different job.', 'Gm7 [C7#11] Fmaj7'),
      S('C9b5', 'b5 with a 9th: C-E-Gb-Bb-D, five notes of the whole-tone scale. A dreamy, floating sound.', 'Gm7 [C9b5] Fmaj7'),
      S('C7#5', 'The 5th raised (G#): augmented 7th, also written C+7 or C7aug. Whole-tone again. G# rises to A, the 3rd of F.', 'Gm7 [C7#5] Fmaj7', 'G# moves up to A.'),
      S('C7b13', 'Compare: the 5th (G) stays and Ab is a tension above it.', 'Gm7 [C7b13] Fm7'),
      S('Caug', 'Without the 7th: the augmented triad. Its three notes divide the octave into major 3rds, so Caug = Eaug = G#aug.', 'C [Caug] F', 'G → G#, then on to A.'),
    ],
  },

  // ------------------------------------------------------------------ Putting it together
  {
    id: 'diatonic',
    group: 'Putting it together',
    title: 'Which extensions does each chord in a key get?',
    about:
      'Stack every note of the C major scale on each chord of the key and remove the notes that clash (a half step above a chord tone). What is left is that chord\'s natural set of extensions.',
    rule: 'I: 9, 13 (avoid 11). ii: 9, 11, 13. iii: 11 only (its 9th and 13th are b9 and b13). IV: 9, #11, 13. V: 9, 13 (avoid 11, or make it sus). vi: 9, 11 (avoid b13). vii: 11, b13 (its 9th is a b9).',
    steps: [
      S('Cmaj9', 'I: the 9 is fine, F (11) clashes with E, so it is left out.'),
      S('Dm11', 'ii: every scale tone works; the 9 (E), 11 (G) and 13 (B) are all whole steps above chord tones.'),
      S('Em11', 'iii: F (its b9) and C (its b13) clash, so the 11 (A) is the only clean extension.'),
      S('Fmaj9#11', 'IV: B is its #11. This is where the Lydian sound lives in a major key.'),
      S('G13', 'V: 9 (A) and 13 (E). The 11 (C) clashes with the 3rd (B), unless you make it G9sus4.'),
      S('Am9', 'vi: 9 (B) and 11 (D) work; its 13th would be F, a b13, so leave it out.'),
      S('Bm11b5', 'vii: the 11 (E) is fine; its 9th would be C, a b9 above the root.'),
      S('Cmaj9', 'Home.'),
    ],
  },
  {
    id: 'ii-v-i',
    group: 'Putting it together',
    title: 'ii–V–I in major and in minor',
    about:
      'The same three chords, but the target decides every tension. In major, everything comes from the major scale; in minor, the ii is half-diminished, the V takes b9 and b13 from harmonic minor, and the i is a m6 or m(maj7).',
    rule: 'Major: ii m9 → V 13 → I maj9 or 6/9. Minor: ii ø7 → V 7b9 (or 7b9b13, alt) → i m6 or m(maj7). Altered dominants also work in major, as an extra-tense color.',
    steps: [
      S('Dm9', 'Major ii: Dorian, natural 9.'),
      S('G13', 'Major V: natural 9 and 13.'),
      S('Cmaj9', 'Major I.'),
      S('Dm7b5', 'Minor ii: the 5th (Ab) comes from C minor.'),
      S('G7b9b13', 'Minor V: Ab (b9) and Eb (b13) are both notes of C minor.'),
      S('Cm6/9', 'Minor i: the 6th and 9th make it settled.'),
      S('Dm9', 'Back to major…'),
      S('G7alt', '…but with an altered V. Still resolves happily to major.'),
      S('C6/9', 'Home.'),
    ],
  },
];

export const EXT_GROUPS = [...new Set(EXT_LESSONS.map((l) => l.group))];

function parse(symbol: string, where: string): Chord {
  const c = parseChordSymbol(symbol);
  if (!c) throw new Error(`Bad chord ${symbol} in ${where}`);
  return c;
}

const C = parseNoteName('C')!;

/** The lesson's chords, moved from C to the chosen root. */
export function extLessonChords(lesson: ExtLesson, root: string): Chord[] {
  return transposeProgression(
    lesson.steps.map((s) => parse(s.symbol, lesson.id)),
    C,
    parseNoteName(root)!,
  );
}

/** A step's context progression and which chord in it is the one being studied. */
export function contextOf(step: ExtStep, root: string): { chords: Chord[]; focus: number[] } | null {
  if (!step.ctx) return null;
  const tokens = step.ctx.split(/\s+/).filter(Boolean);
  const focus: number[] = [];
  const chords = tokens.map((t, i) => {
    if (t.startsWith('[')) focus.push(i);
    return parse(t.replace(/[[\]]/g, ''), step.symbol);
  });
  return { chords: transposeProgression(chords, C, parseNoteName(root)!), focus };
}

/** Stacking order: 1 3 5 7 first, then the upper extensions (9, 11, 13) an octave up. 2/4/6 stay in the first octave. */
const UPPER: Degree[] = ['b9', '9', '#9', '11', '#11', 'b13', '13'];
const rank = (d: Degree) => DEGREES[d][1] + (UPPER.includes(d) ? 7 : 0);

/** Every note of the chord, root in the left hand, the rest stacked in 3rds so each degree is easy to see. */
export function stackedVoicing(c: Chord): Voicing {
  const rootPc = pcOf(c.root);
  let bass = 36;
  while (mod12(bass) !== rootPc) bass++;
  const upper = c.degrees.filter((d) => d !== '1').sort((a, b) => rank(a) - rank(b));
  const notes: VoicedNote[] = [{ midi: bass, label: '1', name: spelledMidiName(bass, c.root), hand: 'L', isBass: true }];
  // Start the right hand at or above the C below middle C.
  let m = Math.max(bass + 12, 48) - 1;
  for (const d of upper) {
    const pc = mod12(rootPc + DEGREES[d][0]);
    m++;
    while (mod12(m) !== pc) m++;
    // Extensions sit above the octave of the root.
    if (UPPER.includes(d)) while (m - bass < 12 + DEGREES[d][0]) m += 12;
    notes.push({ midi: m, label: d, name: spelledMidiName(m, degreeNote(c, d)), hand: 'R', isBass: false });
  }
  return { variant: 'all notes stacked', notes };
}

/** A practical rootless voicing over a bass note, voice-led through the given chords. */
export const playableVoicings = (chords: Chord[]) => smoothBass(voiceProgression(chords, 'rootless', { bassRoot: true }));

const INTERVAL: Record<Degree, string> = {
  '1': 'root',
  b9: 'minor 9th',
  '9': 'major 9th',
  '#9': 'augmented 9th',
  '2': 'major 2nd',
  b3: 'minor 3rd',
  '3': 'major 3rd',
  '4': 'perfect 4th',
  '11': 'perfect 11th',
  '#11': 'augmented 11th',
  b5: 'diminished 5th',
  '5': 'perfect 5th',
  '#5': 'augmented 5th',
  b13: 'minor 13th',
  '6': 'major 6th',
  '13': 'major 13th',
  bb7: 'diminished 7th',
  b7: 'minor 7th',
  '7': 'major 7th',
};

const ALIAS: Partial<Record<Degree, string>> = {
  b9: '= b2',
  '9': '= 2',
  '#9': '= b3 over a major 3rd',
  '11': '= 4',
  '#11': '= b5, with the 5th kept',
  b5: '= #11, replacing the 5th',
  '#5': '= b13, replacing the 5th',
  b13: '= #5, with the 5th kept',
  '13': '= 6',
  bb7: '= 6',
};

const ROLE: Partial<Record<Degree, string>> = {
  '1': 'root',
  '3': 'guide tone',
  b3: 'guide tone',
  '7': 'guide tone',
  b7: 'guide tone',
  bb7: 'guide tone',
  '2': 'replaces the 3rd',
  '4': 'replaces the 3rd',
  '5': 'chord tone',
  b5: 'altered 5th',
  '#5': 'altered 5th',
  '6': 'added note',
};

export interface DegreeRow {
  degree: Degree;
  note: string;
  interval: string;
  alias?: string;
  role: string;
  /** Not in the previous chord of the lesson (compared by pitch class above the root). */
  isNew: boolean;
}

/** One row per degree, in stacking order, with what's new compared with `prev`. */
export function degreeRows(c: Chord, prev?: Chord): DegreeRow[] {
  const prevIv = new Set(
    prev && pcOf(prev.root) === pcOf(c.root) ? prev.degrees.map((d) => DEGREES[d][0] % 12) : [],
  );
  return [...c.degrees]
    .sort((a, b) => rank(a) - rank(b))
    .map((d) => {
      return {
        degree: d,
        note: formatName(degreeNote(c, d)),
        interval: INTERVAL[d],
        alias: ALIAS[d],
        role: ROLE[d] ?? (d.startsWith('b') || d.startsWith('#') ? 'altered tension' : 'tension'),
        isNew: !!prev && pcOf(prev.root) === pcOf(c.root) && !prevIv.has(DEGREES[d][0] % 12),
      };
    });
}

const NAMES: Record<string, string> = {
  '': 'major',
  m: 'minor',
  dim: 'diminished',
  aug: 'augmented',
  sus4: 'suspended 4th',
  sus2: 'suspended 2nd',
  '5': 'power chord',
  '6': 'major 6th',
  m6: 'minor 6th',
  '69': 'six-nine',
  m69: 'minor six-nine',
  add9: 'add 9',
  madd9: 'minor add 9',
  maj7: 'major 7th',
  maj9: 'major 9th',
  maj13: 'major 13th',
  'maj7#11': 'major 7th sharp 11',
  'maj9#11': 'major 9th sharp 11',
  'maj13#11': 'major 13th sharp 11',
  'maj7#5': 'major 7th sharp 5',
  m7: 'minor 7th',
  m9: 'minor 9th',
  m11: 'minor 11th',
  m13: 'minor 13th',
  mmaj7: 'minor-major 7th',
  mmaj9: 'minor-major 9th',
  m7b5: 'half-diminished',
  m9b5: 'half-diminished 9th',
  m11b5: 'half-diminished 11th',
  dim7: 'diminished 7th',
  '7': 'dominant 7th',
  '9': 'dominant 9th',
  '13': 'dominant 13th',
  '7sus4': '7 sus 4',
  '9sus4': '9 sus 4 ("11")',
  '13sus4': '13 sus 4',
  '7sus4b9': 'sus flat 9 (Phrygian)',
  '7b9': '7 flat 9',
  '7#9': '7 sharp 9',
  '7#11': '7 sharp 11',
  '7b5': '7 flat 5',
  '7#5': 'augmented 7th',
  '9b5': '9 flat 5',
  '9#11': '9 sharp 11',
  '13#11': '13 sharp 11',
  '7b13': '7 flat 13',
  '9b13': '9 flat 13',
  '7b9b13': '7 flat 9 flat 13',
  '7#9b13': '7 sharp 9 flat 13',
  '7b9#11': '7 flat 9 sharp 11',
  '7#9#11': '7 sharp 9 sharp 11',
  '13b9': '13 flat 9',
  '7#9#5': '7 sharp 9 sharp 5',
  '7alt': 'altered',
};

export const chordName = (c: Chord) => NAMES[c.suffix] ?? c.suffix;
