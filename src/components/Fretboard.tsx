import { DOUBLE_INLAYS, INLAYS, MAX_FRET, STRINGS, STRING_NAMES, posKey } from '../guitar/fretboard';

export interface FretMark {
  label: string;
  /** CSS modifier: root | guide | chord | tension | scale | ghost | form-C … */
  cls: string;
  /** Draw a ring around the dot (e.g. the note that changed). */
  ring?: boolean;
}

interface Props {
  marks: Map<string, FretMark>;
  /** Strings drawn with an ✕ at the nut. */
  muted?: Set<number>;
  /** Positions currently sounding (posKey), drawn with a pulse. */
  pulse?: Set<string>;
  high?: number;
  onNote?: (string: number, fret: number) => void;
}

const NAME_W = 18;
const OPEN_W = 30;
const FW = 46;
const SP = 22;
const TOP = 14;

const yOf = (s: number) => TOP + (5 - s) * SP;
const xOf = (f: number) => (f === 0 ? NAME_W + OPEN_W / 2 : NAME_W + OPEN_W + (f - 0.5) * FW);

export function Fretboard({ marks, muted, pulse, high, onNote }: Props) {
  let maxMarked = 0;
  for (const k of marks.keys()) maxMarked = Math.max(maxMarked, +k.split(':')[1]);
  const hi = Math.max(high ?? MAX_FRET, maxMarked + 1);
  const width = NAME_W + OPEN_W + hi * FW + 4;
  const height = TOP + 5 * SP + 30;
  const frets = Array.from({ length: hi + 1 }, (_, i) => i);
  const nutX = NAME_W + OPEN_W;

  return (
    <div className="fretboard-wrap">
      <svg className="fretboard" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Guitar fretboard">
        <rect x={nutX} y={TOP - 6} width={hi * FW} height={5 * SP + 12} className="fb-wood" rx={3} />
        {frets
          .filter((f) => INLAYS.includes(f) || DOUBLE_INLAYS.includes(f))
          .map((f) =>
            DOUBLE_INLAYS.includes(f) ? (
              <g key={f}>
                <circle cx={xOf(f)} cy={TOP + 1.5 * SP} r={4.5} className="fb-inlay" />
                <circle cx={xOf(f)} cy={TOP + 3.5 * SP} r={4.5} className="fb-inlay" />
              </g>
            ) : (
              <circle key={f} cx={xOf(f)} cy={TOP + 2.5 * SP} r={4.5} className="fb-inlay" />
            ),
          )}
        {frets.map((f) => (
          <line key={f} x1={nutX + f * FW} x2={nutX + f * FW} y1={TOP - 6} y2={TOP + 5 * SP + 6} className={f === 0 ? 'fb-nut' : 'fb-fret'} />
        ))}
        {STRINGS.map((s) => (
          <g key={s}>
            <line x1={nutX - OPEN_W + 6} x2={nutX + hi * FW} y1={yOf(s)} y2={yOf(s)} className="fb-string" strokeWidth={0.8 + (5 - s) * 0.28} />
            <text x={NAME_W / 2} y={yOf(s) + 4} textAnchor="middle" className="fb-name">
              {STRING_NAMES[s]}
            </text>
          </g>
        ))}
        {frets.slice(1).map((f) => (
          <text key={f} x={xOf(f)} y={height - 8} textAnchor="middle" className={`fb-num ${INLAYS.includes(f) || DOUBLE_INLAYS.includes(f) ? 'on' : ''}`}>
            {f}
          </text>
        ))}
        {onNote &&
          STRINGS.flatMap((s) =>
            frets.map((f) => (
              <rect
                key={posKey(s, f)}
                x={f === 0 ? NAME_W : nutX + (f - 1) * FW}
                y={yOf(s) - SP / 2}
                width={f === 0 ? OPEN_W : FW}
                height={SP}
                className="fb-hit"
                onClick={() => onNote(s, f)}
              />
            )),
          )}
        {[...(muted ?? [])].map((s) => (
          <text key={s} x={xOf(0)} y={yOf(s) + 5} textAnchor="middle" className="fb-muted" pointerEvents="none">
            ✕
          </text>
        ))}
        {[...marks.entries()].map(([k, m]) => {
          const [s, f] = k.split(':').map(Number);
          const on = pulse?.has(k);
          return (
            <g key={k} className={`fb-dot ${m.cls} ${on ? 'pulse' : ''}`} pointerEvents="none">
              {m.ring && <circle cx={xOf(f)} cy={yOf(s)} r={13} className="fb-ring" />}
              <circle cx={xOf(f)} cy={yOf(s)} r={m.cls === 'ghost' ? 6 : 9.5} />
              {m.cls !== 'ghost' && (
                <text x={xOf(f)} y={yOf(s) + 3.5} textAnchor="middle">
                  {m.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
