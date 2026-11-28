import { degreeLabel } from '../guitar/shapes';
import { Chord, chordSymbol } from '../theory/chords';
import { Voicing } from '../theory/voicings';

interface Props {
  chords: Chord[];
  voicings: Voicing[];
  active?: number | null;
  onSelect?: (i: number) => void;
}

const COL = 92;
const LEFT = 34;
const TOP = 30;
const PX = 9;

type Link = { from: number; to: number };

/** Pair each voice with where it goes next: bass to bass; upper voices in order if the counts match, else nearest note. */
function links(a: Voicing, b: Voicing): Link[] {
  const out: Link[] = [];
  const ba = a.notes.find((n) => n.isBass);
  const bb = b.notes.find((n) => n.isBass);
  if (ba && bb) out.push({ from: ba.midi, to: bb.midi });
  const ua = a.notes.filter((n) => !n.isBass).map((n) => n.midi).sort((x, y) => x - y);
  const ub = b.notes.filter((n) => !n.isBass).map((n) => n.midi).sort((x, y) => x - y);
  if (!ua.length || !ub.length) return out;
  if (ua.length === ub.length) ua.forEach((m, i) => out.push({ from: m, to: ub[i] }));
  else {
    const nearest = (m: number, xs: number[]) => xs.reduce((best, x) => (Math.abs(x - m) < Math.abs(best - m) ? x : best));
    const reached = new Set<number>();
    ua.forEach((m) => {
      const t = nearest(m, ub);
      reached.add(t);
      out.push({ from: m, to: t });
    });
    // New voices that nothing led into come from the nearest previous note.
    ub.filter((m) => !reached.has(m)).forEach((m) => out.push({ from: nearest(m, ua), to: m }));
  }
  return out;
}

const motionClass = (d: number) => (d === 0 ? 'vg-hold' : d <= 2 ? 'vg-step' : d <= 4 ? 'vg-skip' : 'vg-leap');

/** Every voice as a line from chord to chord, so you can see which notes hold, step or leap. */
export function VoiceGraph({ chords, voicings, active, onSelect }: Props) {
  const all = voicings.flatMap((v) => v.notes.map((n) => n.midi));
  if (!all.length) return null;
  const lo = Math.min(...all) - 2;
  const hi = Math.max(...all) + 2;
  const height = TOP + (hi - lo) * PX + 12;
  const width = LEFT + voicings.length * COL;
  const y = (m: number) => TOP + (hi - m) * PX;
  const x = (i: number) => LEFT + i * COL + COL / 2;
  const cs: number[] = [];
  for (let m = lo; m <= hi; m++) if (m % 12 === 0) cs.push(m);

  return (
    <div className="vg-wrap">
      <svg className="vg" viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label="Voice-leading graph">
        {active != null && active >= 0 && <rect x={LEFT + active * COL + 4} y={2} width={COL - 8} height={height - 4} rx={6} className="vg-active" />}
        {cs.map((m) => (
          <g key={m}>
            <line x1={LEFT} x2={width} y1={y(m)} y2={y(m)} className="vg-octave" />
            <text x={LEFT - 6} y={y(m) + 3} textAnchor="end" className="vg-oct-label">
              C{m / 12 - 1}
            </text>
          </g>
        ))}
        {voicings.slice(1).map((v, i) =>
          links(voicings[i], v).map((l, k) => (
            <line
              key={`${i}-${k}`}
              x1={x(i) + 8}
              y1={y(l.from)}
              x2={x(i + 1) - 8}
              y2={y(l.to)}
              className={`vg-link ${motionClass(Math.abs(l.to - l.from))}`}
            />
          )),
        )}
        {voicings.map((v, i) => (
          <g key={i} onClick={() => onSelect?.(i)} className="vg-col">
            <rect x={LEFT + i * COL} y={0} width={COL} height={height} fill="transparent" />
            <text x={x(i)} y={16} textAnchor="middle" className="vg-symbol">
              {chords[i] ? chordSymbol(chords[i]) : ''}
            </text>
            {v.notes.map((n) => {
              const label = n.isBass && chords[i] ? degreeLabel(chords[i], n.midi) ?? n.label : n.label;
              return (
                <g key={n.midi} className={`vg-note ${n.isBass ? 'bass' : ''}`}>
                  <circle cx={x(i)} cy={y(n.midi)} r={8} />
                  <text x={x(i)} y={y(n.midi) + 3} textAnchor="middle">
                    {label}
                  </text>
                  <title>{n.name}</title>
                </g>
              );
            })}
          </g>
        ))}
      </svg>
      <div className="legend vg-legend">
        <span className="vg-hold">Held (common tone)</span>
        <span className="vg-step">Step (1–2 semitones)</span>
        <span className="vg-skip">Skip (3–4)</span>
        <span className="vg-leap">Leap (5+)</span>
        <span className="vg-bass">Bass</span>
      </div>
    </div>
  );
}
