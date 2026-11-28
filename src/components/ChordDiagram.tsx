import { roleOf } from '../guitar/fretboard';
import { GuitarShape, fretted } from '../guitar/shapes';

interface Props {
  shape: GuitarShape;
  title?: string;
  subtitle?: string;
  /** Strings to highlight (e.g. the note that changed from the previous grip). */
  changed?: Set<number>;
  active?: boolean;
  labels?: 'degree' | 'note' | 'finger';
  onClick?: () => void;
}

const SX = 16;
const FY = 19;
const LEFT = 22;
const TOP = 20;
const ROWS = 5;

export const noteOnly = (n: string | null) => (n ? n.replace(/-?\d+$/, '') : '');

export function ChordDiagram({ shape, title, subtitle, changed, active, labels = 'degree', onClick }: Props) {
  const fr = fretted(shape.frets);
  const max = fr.length ? Math.max(...fr) : 0;
  const min = fr.length ? Math.min(...fr) : 0;
  const base = max <= ROWS ? 1 : min;
  const width = LEFT + 5 * SX + 14;
  const height = TOP + ROWS * FY + 22;
  const x = (s: number) => LEFT + s * SX;
  const y = (f: number) => TOP + (f - base + 0.5) * FY;

  return (
    <button className={`diagram ${active ? 'active' : ''}`} onClick={onClick} type="button">
      {title && <span className="d-title">{title}</span>}
      <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-label={`${shape.symbol} chord diagram`}>
        {base === 1 ? (
          <line x1={x(0)} x2={x(5)} y1={TOP} y2={TOP} className="d-nut" />
        ) : (
          <text x={LEFT - 6} y={y(base) + 4} textAnchor="end" className="d-base">
            {base}
          </text>
        )}
        {Array.from({ length: ROWS + 1 }, (_, i) => (
          <line key={i} x1={x(0)} x2={x(5)} y1={TOP + i * FY} y2={TOP + i * FY} className="d-fret" />
        ))}
        {shape.frets.map((_, s) => (
          <line key={s} x1={x(s)} x2={x(s)} y1={TOP} y2={TOP + ROWS * FY} className={`d-string ${changed?.has(s) ? 'changed' : ''}`} />
        ))}
        {shape.frets.map((f, s) =>
          f === 0 ? (
            <circle key={s} cx={x(s)} cy={TOP - 8} r={4} className={`d-open ${roleOf(shape.labels[s])}`} />
          ) : f < 0 ? (
            <text key={s} x={x(s)} y={TOP - 4} textAnchor="middle" className="d-mute">
              ✕
            </text>
          ) : null,
        )}
        {shape.barre && (
          <rect
            x={x(shape.barre.from) - 6}
            y={y(shape.barre.fret) - 6}
            width={x(shape.barre.to) - x(shape.barre.from) + 12}
            height={12}
            rx={6}
            className="d-barre"
          />
        )}
        {shape.frets.map((f, s) =>
          f > 0 ? (
            <g key={s} className={`d-dot ${roleOf(shape.labels[s])} ${changed?.has(s) ? 'changed' : ''}`}>
              <circle cx={x(s)} cy={y(f)} r={6.5} />
              <text x={x(s)} y={y(f) + 3} textAnchor="middle">
                {shape.fingers[s] || ''}
              </text>
            </g>
          ) : null,
        )}
        {shape.frets.map((f, s) =>
          f >= 0 ? (
            <text key={s} x={x(s)} y={height - 6} textAnchor="middle" className={`d-label ${roleOf(shape.labels[s])} ${changed?.has(s) ? 'changed' : ''}`}>
              {labels === 'note' ? noteOnly(shape.names[s]) : labels === 'finger' ? shape.fingers[s] || 'o' : shape.labels[s]}
            </text>
          ) : null,
        )}
      </svg>
      {subtitle && <span className="d-sub">{subtitle}</span>}
    </button>
  );
}
