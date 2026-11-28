import { describe, expect, it } from 'vitest';
import { CHORD_TYPES, DEGREES, Chord, makeChord } from '../theory/chords';
import { mod12, parseNoteName, pcOf } from '../theory/notes';
import { KEYS } from '../theory/progressions';
import { fretMidi } from './fretboard';
import { PATTERNS, hitStrings } from './patterns';
import { SCALES, arpeggioDegrees, scaleById, scalePositions, scaleSemis, wholeNeck } from './scales';
import {
  CAGED,
  GuitarShape,
  LADDERS,
  OPEN_CHORDS,
  TEMPLATES,
  cagedForms,
  findShapes,
  fingering,
  makeShape,
  openShape,
  parseFrets,
  placeLadder,
  placeTemplate,
  shapePosition,
  sounding,
  voiceGuitarProgression,
} from './shapes';

const ROOTS = KEYS.map((k) => parseNoteName(k)!);

function chordPcs(c: Chord) {
  return new Set(c.degrees.map((d) => mod12(pcOf(c.root) + DEGREES[d][0])));
}

/** The shape sounds only chord tones, has the root in the bass and keeps the 3rd and 7th. */
function expectValid(c: Chord, s: GuitarShape) {
  const pcs = chordPcs(c);
  const have = new Set(s.midis.map(mod12));
  for (const p of have) expect(pcs.has(p), `${s.symbol} ${s.frets} has a foreign note`).toBe(true);
  expect(mod12(s.midis[0]), `${s.symbol} ${s.frets} bass`).toBe(pcOf(c.root));
  const third = c.degrees.find((d) => ['3', 'b3', '4', '2'].includes(d));
  if (third) expect(have.has(mod12(pcOf(c.root) + DEGREES[third][0])), `${s.symbol} ${s.frets} 3rd`).toBe(true);
  const seventh = c.degrees.find((d) => ['7', 'b7', 'bb7'].includes(d));
  if (seventh) expect(have.has(mod12(pcOf(c.root) + DEGREES[seventh][0])), `${s.symbol} ${s.frets} 7th`).toBe(true);
  // Labels match the actual intervals.
  sounding(s.frets).forEach((str) => {
    const label = s.labels[str]!;
    expect(mod12(fretMidi(str, s.frets[str]) - pcOf(c.root))).toBe(DEGREES[label as keyof typeof DEGREES][0] % 12);
  });
  const fr = s.frets.filter((f) => f > 0);
  expect(fingering(s.frets), `${s.symbol} ${s.frets} playable`).not.toBeNull();
  if (fr.length) expect(Math.max(...fr) - Math.min(...fr)).toBeLessThanOrEqual(4);
}

describe('fingering', () => {
  it('fingers common open chords the standard way', () => {
    expect(fingering(parseFrets('x32010'))!.fingers).toEqual([0, 3, 2, 0, 1, 0]);
    expect(fingering(parseFrets('xx0232'))!.fingers).toEqual([0, 0, 0, 1, 3, 2]);
    expect(fingering(parseFrets('x02210'))!.fingers).toEqual([0, 0, 2, 3, 1, 0]);
  });
  it('finds full and partial barres', () => {
    const f = fingering(parseFrets('133211'))!;
    expect(f.barre).toEqual({ fret: 1, from: 0, to: 5 });
    expect(f.fingers).toEqual([1, 3, 4, 2, 1, 1]);
    const small = fingering(parseFrets('xx3211'))!;
    expect(small.barre).toEqual({ fret: 1, from: 4, to: 5 });
  });
  it('lets one finger cover adjacent strings when it has to (C13)', () => {
    expect(fingering(parseFrets('x32335'))).not.toBeNull();
  });
});

describe('open chords', () => {
  it.each(OPEN_CHORDS.map((o) => [o.symbol, o]))('%s is spelled right', (_, oc) => {
    const { chord, shape } = openShape(oc);
    expectValid(chord, shape);
  });
});

describe('templates', () => {
  it('every movable grip is correct in all 12 keys', () => {
    for (const t of TEMPLATES) {
      for (const root of ROOTS) {
        const c = makeChord(root, t.suffix);
        const frets = placeTemplate(pcOf(root), t.rootString, t.offsets)!;
        const s = makeShape(c, frets, t.name, 'template');
        expect(s, `${t.suffix} ${t.name} ${frets}`).not.toBeNull();
        expectValid(c, s!);
      }
    }
  });

  it('CAGED forms of C line up as C-A-G-E-D', () => {
    const forms = cagedForms(parseNoteName('C')!, '');
    expect(forms.map((f) => f.form)).toEqual(['C', 'A', 'G', 'E', 'D']);
    expect(forms[0].shape.frets).toEqual(parseFrets('x32010'));
    expect(forms[1].shape.frets).toEqual([-1, 3, 5, 5, 5, 3]);
    expect(forms[3].shape.frets).toEqual([8, 10, 10, 9, 8, 8]);
    for (let i = 1; i < 5; i++) expect(shapePosition(forms[i].shape.frets)).toBeGreaterThan(shapePosition(forms[i - 1].shape.frets));
  });

  it('CAGED forms exist for every quality and key', () => {
    for (const q of Object.keys(CAGED)) for (const r of ROOTS) expect(cagedForms(r, q)).toHaveLength(5);
  });

  it('extension ladders are spelled right in all keys and change few notes per rung', () => {
    for (const l of LADDERS) {
      for (const r of ROOTS) {
        const rungs = placeLadder(r, l);
        rungs.forEach((x) => expectValid(x.chord, x.shape));
        rungs.slice(1).forEach((x) => expect(x.changed.size).toBeGreaterThan(0));
      }
    }
  });
});

describe('findShapes', () => {
  it('finds a playable grip for every chord type in every key', () => {
    for (const suffix of Object.keys(CHORD_TYPES)) {
      for (const root of ROOTS) {
        const c = makeChord(root, suffix);
        const shapes = findShapes(c);
        expect(shapes.length, `${suffix} on ${root.letter}`).toBeGreaterThan(0);
        expectValid(c, shapes[0]);
      }
    }
  });

  it('prefers the open shape for open chords', () => {
    expect(findShapes(makeChord(parseNoteName('G')!, ''))[0].frets).toEqual(parseFrets('320003'));
    expect(findShapes(makeChord(parseNoteName('A')!, 'm7'))[0].source).toBe('open');
  });

  it('handles slash chords with the bass on the bottom', () => {
    const c = makeChord(parseNoteName('C')!, '', 4, parseNoteName('E')!);
    const s = findShapes(c)[0];
    expect(mod12(s.midis[0])).toBe(4);
  });
});

describe('voiceGuitarProgression', () => {
  it('keeps a ii–V–I in one area of the neck', () => {
    const chords = [makeChord(parseNoteName('D')!, 'm7'), makeChord(parseNoteName('G')!, '7'), makeChord(parseNoteName('C')!, 'maj7')];
    const shapes = voiceGuitarProgression(chords);
    expect(shapes).toHaveLength(3);
    const pos = shapes.map((s) => shapePosition(s.frets));
    expect(Math.max(...pos) - Math.min(...pos)).toBeLessThanOrEqual(4);
  });
});

describe('scales', () => {
  const A = parseNoteName('A')!;
  it('A minor pentatonic box 1 sits at the 5th fret', () => {
    const box = scalePositions(A, scaleById('minpent'))[0];
    expect(box.notes).toHaveLength(12);
    expect(box.notes.map((n) => n.fret)).toEqual([5, 8, 5, 7, 5, 7, 5, 7, 5, 8, 5, 8]);
  });

  it.each(SCALES.map((s) => [s.name, s]))('%s positions use only scale notes and cover the neck', (_, scale) => {
    for (const root of ROOTS) {
      const positions = scalePositions(root, scale);
      const core = scale.degrees.filter((d) => !(scale.extra ?? []).includes(d));
      expect(positions).toHaveLength(core.length);
      const allowed = new Set(scale.degrees.map((d) => mod12(pcOf(root) + scaleSemis(d))));
      for (const p of positions) {
        for (const n of p.notes) {
          expect(allowed.has(mod12(n.midi))).toBe(true);
          expect(n.midi).toBe(fretMidi(n.string, n.fret));
          expect(n.fret).toBeGreaterThanOrEqual(0);
        }
        const perString = core.length === 5 ? 2 : 3;
        expect(p.notes.filter((n) => !(scale.extra ?? []).includes(n.degree))).toHaveLength(perString * 6);
      }
      // Together the positions reach every scale note between frets 0 and 12 (on some octave).
      const covered = new Set(positions.flatMap((p) => p.notes.map((n) => `${n.string}:${n.fret % 12}`)));
      for (const n of wholeNeck(root, scale, 11)) {
        if ((scale.extra ?? []).includes(n.degree)) continue;
        expect(covered.has(`${n.string}:${n.fret}`), `${scale.id} ${n.string}:${n.fret}`).toBe(true);
      }
    }
  });

  it('builds the scale’s own chord for the arpeggio overlay', () => {
    expect([...arpeggioDegrees(scaleById('dorian'))]).toEqual(['1', 'b3', '5', 'b7']);
    expect([...arpeggioDegrees(scaleById('majpent'))]).toEqual(['1', '3', '5']);
    expect([...arpeggioDegrees(scaleById('blues'))]).toEqual(['1', 'b3', '5', 'b7']);
  });
});

describe('patterns', () => {
  it('every hit lands on a sounding string of every open chord', () => {
    for (const p of PATTERNS) {
      for (const oc of OPEN_CHORDS) {
        const { shape } = openShape(oc);
        const snd = new Set(sounding(shape.frets));
        for (const slot of p.steps) for (const h of slot) for (const s of hitStrings(shape, h)) expect(snd.has(s)).toBe(true);
      }
      expect(p.steps).toHaveLength(p.beats * p.sub);
    }
  });
});
