import { describe, expect, it } from 'vitest';
import { findShapes } from '../guitar/shapes';
import { DEGREES, chordSymbol, parseChordSymbol } from './chords';
import { EXT_LESSONS, contextOf, degreeRows, extLessonChords, playableVoicings, stackedVoicing } from './extensions';
import { mod12, pcOf } from './notes';
import { KEYS } from './progressions';

describe('extension lessons', () => {
  it('every chord and context progression parses in every root', () => {
    for (const l of EXT_LESSONS) {
      for (const k of KEYS) {
        expect(extLessonChords(l, k)).toHaveLength(l.steps.length);
        for (const s of l.steps) {
          const ctx = contextOf(s, k);
          if (s.ctx) {
            expect(ctx!.focus.length, `${l.id} ${s.symbol}`).toBeGreaterThan(0);
            // The bracketed chord is the step's own chord.
            const own = extLessonChords({ ...l, steps: [s] }, k)[0];
            expect(chordSymbol(ctx!.chords[ctx!.focus[0]])).toBe(chordSymbol(own));
          }
        }
      }
    }
  });

  it('stacks every degree once, root at the bottom', () => {
    for (const l of EXT_LESSONS) {
      for (const k of KEYS) {
        for (const c of extLessonChords(l, k)) {
          const v = stackedVoicing(c);
          expect(v.notes).toHaveLength(c.degrees.length);
          expect(mod12(v.notes[0].midi)).toBe(pcOf(c.root));
          const m = v.notes.map((n) => n.midi);
          expect([...m].sort((a, b) => a - b)).toEqual(m);
          v.notes.forEach((n) => expect(mod12(n.midi - v.notes[0].midi)).toBe(DEGREES[n.label as keyof typeof DEGREES][0] % 12));
          expect(m[m.length - 1]).toBeLessThanOrEqual(88);
        }
      }
    }
  });

  it('has playable piano and guitar voicings', () => {
    for (const l of EXT_LESSONS) {
      const chords = extLessonChords(l, 'C');
      expect(playableVoicings(chords)).toHaveLength(chords.length);
      for (const c of chords) expect(findShapes(c, 3, true).length, chordSymbol(c)).toBeGreaterThan(0);
    }
  });

  it('marks what each step adds', () => {
    const c9 = parseChordSymbol('C9')!;
    const c7 = parseChordSymbol('C7')!;
    expect(degreeRows(c9, c7).filter((r) => r.isNew).map((r) => r.degree)).toEqual(['9']);
    const alt = degreeRows(parseChordSymbol('C7alt')!);
    expect(alt.map((r) => r.note)).toEqual(['C', 'E', 'Bb', 'Db', 'D#', 'F#', 'Ab']);
  });

  it('reads the new symbols', () => {
    expect(parseChordSymbol('Csusb9')!.suffix).toBe('7sus4b9');
    expect(parseChordSymbol('C9b5')!.suffix).toBe('9b5');
    expect(parseChordSymbol('C11')!.suffix).toBe('9sus4');
  });
});
