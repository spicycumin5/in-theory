import { posKey, roleOf } from '../../guitar/fretboard';
import { GuitarShape, sounding } from '../../guitar/shapes';
import { KEYS } from '../../theory/progressions';
import { noteOnly } from '../ChordDiagram';
import { FretMark } from '../Fretboard';

export type LabelMode = 'degree' | 'note';

export function shapeMarks(shape: GuitarShape | undefined, mode: LabelMode, changed?: Set<number>): Map<string, FretMark> {
  const m = new Map<string, FretMark>();
  if (!shape) return m;
  for (const s of sounding(shape.frets)) {
    m.set(posKey(s, shape.frets[s]), {
      label: mode === 'degree' ? shape.labels[s] ?? '' : noteOnly(shape.names[s]),
      cls: roleOf(shape.labels[s]),
      ring: changed?.has(s),
    });
  }
  return m;
}

export const mutedStrings = (shape: GuitarShape | undefined) => new Set(shape ? shape.frets.flatMap((f, s) => (f < 0 ? [s] : [])) : []);

export function KeyPicker({ value, onChange, label = 'Root' }: { value: string; onChange: (k: string) => void; label?: string }) {
  return (
    <div className="field">
      <span>{label}</span>
      <div className="keys">
        {KEYS.map((k) => (
          <button key={k} className={k === value ? 'on' : ''} onClick={() => onChange(k)}>
            {k}
          </button>
        ))}
      </div>
    </div>
  );
}

export function RoleLegend() {
  return (
    <div className="legend g-legend">
      <span className="g-root">Root</span>
      <span className="g-guide">3rd / 7th (guide tones)</span>
      <span className="g-chord">5th / 6th</span>
      <span className="g-tension">Tensions (9, 11, 13, altered)</span>
    </div>
  );
}
