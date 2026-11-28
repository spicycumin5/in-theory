import { describe, expect, it } from 'vitest';
import { guitarInversions, SEVENTH_SETS, TRIAD_SETS } from '../guitar/inversions';
import { DEGREES, chordSymbol, makeChord } from './chords';
import { LESSONS, blockVoicings, lessonChords, voiceLed } from './context';
import { INV_QUALITIES, inversions, stackTones } from './inversions';
import { mod12, parseNoteName, pcOf } from './notes';
import { KEYS } from './progressions';
import { motionCost, upperNotes } from './voicings';

const ROOTS = KEYS.map((k) => parseNoteName(k)!);

describe('inversions (piano)', () => {
  it('names C major inversions as slash chords with the right bass', () => {
    const inv = inversions(parseNoteName('C')!, '');
    expect(inv.map((i) => chordSymbol(i.chord))).toEqual(['C', 'C/E', 'C/G']);
    expect(inv.map((i) => i.info.figure)).toEqual(['5/3', '6', '6/4']);
    expect(inv[1].notes.map((n) => n.name)).toEqual(['E4', 'G4', 'C5']);
  });

  it('gives 4 inversions of a 7th chord, each in close position', () => {
    const inv = inversions(parseNoteName('G')!, '7');
    expect(inv.map((i) => chordSymbol(i.chord))).toEqual(['G7', 'G7/B', 'G7/D', 'G7/F']);
    expect(inv[3].info.figure).toBe('4/2');
    for (const i of inv) {
      const m = i.notes.map((n) => n.midi);
      expect(m[m.length - 1] - m[0]).toBeLessThan(12);
    }
  });

  it('every quality and root has the bass note at the bottom', () => {
    for (const q of INV_QUALITIES) {
      for (const r of ROOTS) {
        for (const i of inversions(r, q.suffix)) {
          expect(mod12(i.notes[0].midi)).toBe(mod12(pcOf(r) + DEGREES[i.bass][0]));
          expect(i.notes).toHaveLength(stackTones(i.chord).length);
        }
      }
    }
  });
});

describe('inversions (guitar)', () => {
  it('finds every inversion on every string set, with the bass on the lowest string', () => {
    for (const q of INV_QUALITIES) {
      const sets = q.kind === 'triad' ? TRIAD_SETS : SEVENTH_SETS;
      for (const set of sets) {
        for (const r of ROOTS) {
          const all = guitarInversions(r, q.suffix, set);
          const n = q.kind === 'triad' ? 3 : 4;
          for (let k = 0; k < n; k++) expect(all.some((x) => x.index === k), `${q.suffix} ${set.id} inv ${k}`).toBe(true);
          for (const x of all) {
            expect(x.shape.midis).toHaveLength(n);
            const pcs = new Set(x.shape.midis.map(mod12));
            expect(pcs.size).toBe(n);
            expect(mod12(x.shape.midis[0])).toBe(pcOf(x.chord.bass ?? x.chord.root));
          }
        }
      }
    }
  });

  it('C major on strings 3-2-1 climbs root → 1st → 2nd inversion', () => {
    const all = guitarInversions(parseNoteName('C')!, '', TRIAD_SETS[0]);
    expect(all.slice(0, 4).map((x) => x.shape.frets.slice(3))).toEqual([
      [0, 1, 0],
      [5, 5, 3],
      [9, 8, 8],
      [12, 13, 12],
    ]);
    expect(all.slice(0, 4).map((x) => x.index)).toEqual([2, 0, 1, 2]);
  });
});

describe('lessons', () => {
  it('all parse in every key', () => {
    for (const l of LESSONS) for (const k of KEYS) expect(lessonChords(l, k)).toHaveLength(l.steps.length);
  });

  it('voice-led versions move less than root-position blocks', () => {
    for (const l of LESSONS) {
      const chords = lessonChords(l, 'C');
      const total = (vs: ReturnType<typeof voiceLed>) =>
        vs.slice(1).reduce((s, v, i) => s + motionCost(upperNotes(vs[i]), upperNotes(v)), 0);
      expect(total(voiceLed(chords)), l.id).toBeLessThanOrEqual(total(blockVoicings(chords)));
    }
  });

  it('slash chords keep their bass note', () => {
    const chords = lessonChords(LESSONS.find((l) => l.id === 'walkdown')!, 'C');
    const bass = voiceLed(chords).map((v) => mod12(v.notes.find((n) => n.isBass)!.midi));
    expect(bass).toEqual([0, 11, 9, 7, 5, 4, 2, 7, 0]);
    // …and the line really walks down by step instead of jumping octaves.
    const midis = voiceLed(chords).map((v) => v.notes.find((n) => n.isBass)!.midi);
    for (let i = 1; i < 7; i++) expect(midis[i - 1] - midis[i]).toBeGreaterThan(0), expect(midis[i - 1] - midis[i]).toBeLessThanOrEqual(2);
  });

  it('the minor line cliché moves one voice by half steps', () => {
    const chords = lessonChords(LESSONS.find((l) => l.id === 'cliche-minor')!, 'C');
    const v = voiceLed(chords);
    for (let i = 1; i < v.length; i++) expect(motionCost(upperNotes(v[i - 1]), upperNotes(v[i]))).toBeLessThanOrEqual(2);
    expect(makeChord(parseNoteName('A')!, 'mmaj7').degrees).toContain('7');
  });
});
