import { useMemo, useState } from 'react';
import { ensureGuitar, pluck, strum } from '../../audio/guitar';
import { fretMidi, posKey, roleOf } from '../../guitar/fretboard';
import { CAGED_QUALITIES, cagedForms, fretted, sounding } from '../../guitar/shapes';
import { displaySuffix } from '../../theory/chords';
import { parseNoteName } from '../../theory/notes';
import { ChordDiagram, noteOnly } from '../ChordDiagram';
import { FretMark, Fretboard } from '../Fretboard';
import { LabelMode, RoleLegend } from './common';

const ABOUT: Record<string, string> = {
  C: 'Root on the 5th string under the ring finger, with another root on the B string. Hard to barre, so most players use the top 4 strings.',
  A: 'Root on the 5th string under a barre. The workhorse movable shape with E.',
  G: 'Root on the 6th string with the pinky, plus roots on G and high e. Usually played as a fragment (the top 3–4 strings).',
  E: 'Root on the 6th string under a full barre: the F-chord shape. The other workhorse.',
  D: 'Root on the 4th string, with the 3rd on top. Great on the top 3 strings.',
};

export function CagedView({ rootName, labels }: { rootName: string; labels: LabelMode }) {
  const [suffix, setSuffix] = useState('');
  const [focus, setFocus] = useState<string>('all');
  const root = parseNoteName(rootName)!;
  const forms = useMemo(() => cagedForms(root, suffix), [rootName, suffix]);
  const symbol = rootName + displaySuffix(suffix);

  const marks = useMemo(() => {
    const m = new Map<string, FretMark>();
    const label = (sh: (typeof forms)[number]['shape'], s: number) => (labels === 'degree' ? sh.labels[s] ?? '' : noteOnly(sh.names[s]));
    for (const f of forms) {
      for (const s of sounding(f.shape.frets)) {
        const k = posKey(s, f.shape.frets[s]);
        if (focus === 'all') {
          if (!m.has(k)) m.set(k, { label: label(f.shape, s), cls: `form-${f.form}` });
        } else if (f.form !== focus && !m.has(k)) m.set(k, { label: '', cls: 'ghost' });
      }
    }
    const f = forms.find((x) => x.form === focus);
    if (f) for (const s of sounding(f.shape.frets)) m.set(posKey(s, f.shape.frets[s]), { label: label(f.shape, s), cls: roleOf(f.shape.labels[s]) });
    return m;
  }, [forms, focus, labels]);

  return (
    <>
      <section className="panel">
        <div className="row wrap">
          {CAGED_QUALITIES.map((q) => (
            <button key={q.suffix} className={q.suffix === suffix ? 'on' : ''} onClick={() => setSuffix(q.suffix)}>
              {q.name}
            </button>
          ))}
          <span className="keyinfo">
            The five shapes of <b>{symbol}</b>
          </span>
        </div>
        <p className="hint">
          CAGED: the open C, A, G, E and D chord shapes, slid up the neck, are the <i>same</i> chord in five places. They always come in the order
          C → A → G → E → D → C, and each one shares notes with the next, so the roots link them together. Learn where the roots are in each shape and
          you can find any chord anywhere.
        </p>
        <div className="row wrap">
          <button className={focus === 'all' ? 'on' : ''} onClick={() => setFocus('all')}>
            All five
          </button>
          {forms.map((f) => (
            <button key={f.form} className={`${focus === f.form ? 'on' : ''} form-btn form-${f.form}`} onClick={() => setFocus(f.form)}>
              {f.form}-shape
            </button>
          ))}
        </div>
      </section>

      <Fretboard marks={marks} high={15} onNote={(s, f) => ensureGuitar().then(() => pluck(fretMidi(s, f), 1.5))} />
      {focus === 'all' ? (
        <div className="legend g-legend">
          {forms.map((f) => (
            <span key={f.form} className={`form-${f.form}`}>
              {f.form}-shape
            </span>
          ))}
          <span>Where shapes overlap, the dot shows the lower shape</span>
        </div>
      ) : (
        <RoleLegend />
      )}

      <section className="panel">
        <div className="diagrams">
          {forms.map((f) => {
            const fr = fretted(f.shape.frets);
            return (
              <ChordDiagram
                key={f.form}
                shape={f.shape}
                title={`${f.form}-shape`}
                subtitle={fr.length ? `frets ${Math.min(...fr)}–${Math.max(...fr)}` : 'open'}
                labels={labels}
                active={focus === f.form}
                onClick={() => {
                  setFocus(f.form);
                  ensureGuitar().then(() => strum(f.shape.midis));
                }}
              />
            );
          })}
        </div>
        {focus !== 'all' && <p className="reharm-note">{ABOUT[focus]}</p>}
      </section>
    </>
  );
}
