import { useEffect, useMemo, useRef, useState } from 'react';
import { ensureGuitar, playLine, pluck } from '../../audio/guitar';
import { fretMidi, posKey } from '../../guitar/fretboard';
import { SCALES, ScaleNote, arpeggioDegrees, scaleById, scalePositions, wholeNeck } from '../../guitar/scales';
import { parseNoteName } from '../../theory/notes';
import { FretMark, Fretboard } from '../Fretboard';
import { LabelMode } from './common';

const GROUPS = [...new Set(SCALES.map((s) => s.group))];

const TIPS = [
  'Play one position up and down with a metronome at a slow tempo, saying the degree names out loud.',
  'Find every root (the black dots) in the position before you play anything else. Everything hangs off them.',
  'Connect neighboring positions: the top notes of one are the bottom notes of the next.',
  'Turn on "Chord tones" and improvise using only those, then add the other notes as passing tones.',
  'Land on the color note (red) on a strong beat to hear what makes the mode different.',
];

export function ScalesView({ rootName, labels, visible }: { rootName: string; labels: LabelMode; visible: boolean }) {
  const [scaleId, setScaleId] = useState('minpent');
  const [pos, setPos] = useState(0);
  const [arp, setArp] = useState(false);
  const [playing, setPlaying] = useState<number | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  const root = parseNoteName(rootName)!;
  const scale = scaleById(scaleId);
  const positions = useMemo(() => scalePositions(root, scale), [rootName, scaleId]);
  const neck = useMemo(() => wholeNeck(root, scale, 17), [rootName, scaleId]);
  const arpSet = useMemo(() => arpeggioDegrees(scale), [scaleId]);
  const current = pos >= 0 ? positions[Math.min(pos, positions.length - 1)] : null;

  const stop = () => {
    stopRef.current?.();
    stopRef.current = null;
  };
  useEffect(() => {
    stop();
    if (pos >= positions.length) setPos(0);
  }, [scaleId, rootName]);
  useEffect(() => {
    if (!visible) stop();
  }, [visible]);

  const line: ScaleNote[] = useMemo(() => {
    const up = current ? current.notes : positions[0].notes;
    return [...up, ...[...up].reverse().slice(1)];
  }, [current, positions]);

  const play = async () => {
    stop();
    await ensureGuitar();
    stopRef.current = playLine(
      line.map((n) => n.midi),
      110,
      setPlaying,
    );
  };

  const marks = useMemo(() => {
    const m = new Map<string, FretMark>();
    const cls = (d: string) => (d === '1' ? 'root' : arp && arpSet.has(d) ? 'guide' : d === scale.character ? 'tension' : 'scale');
    const label = (n: ScaleNote) => (labels === 'degree' ? n.degree : n.name);
    if (current) {
      neck.forEach((n) => m.set(posKey(n.string, n.fret), { label: '', cls: 'ghost' }));
      current.notes.forEach((n) => m.set(posKey(n.string, n.fret), { label: label(n), cls: cls(n.degree) }));
    } else {
      neck.forEach((n) => m.set(posKey(n.string, n.fret), { label: label(n), cls: cls(n.degree) }));
    }
    return m;
  }, [current, neck, labels, arp, arpSet, scale]);

  const pulse = useMemo(() => {
    const n = playing !== null ? line[playing] : undefined;
    return new Set(n ? [posKey(n.string, n.fret)] : []);
  }, [playing, line]);

  return (
    <>
      <section className="panel">
        <div className="g-controls">
          <div className="field">
            <span>Scale</span>
            <select value={scaleId} onChange={(e) => setScaleId(e.target.value)}>
              {GROUPS.map((g) => (
                <optgroup key={g} label={g}>
                  {SCALES.filter((s) => s.group === g).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div className="field">
            <span>Position</span>
            <div className="row wrap">
              <button className={pos === -1 ? 'on' : ''} onClick={() => setPos(-1)}>
                Whole neck
              </button>
              {positions.map((p, i) => (
                <button key={i} className={i === pos ? 'on' : ''} onClick={() => setPos(i)} title={`Frets ${p.lo}–${p.hi}`}>
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="row wrap">
          <button className="primary" onClick={() => (playing !== null ? stop() : play())}>
            {playing !== null ? '■ Stop' : current ? '▶ Play position' : '▶ Play box 1'}
          </button>
          <label className="check">
            <input type="checkbox" checked={arp} onChange={(e) => setArp(e.target.checked)} />
            Chord tones ({[...arpSet].join('-')})
          </label>
          {current && (
            <span className="keyinfo">
              {rootName} {scale.name} · {current.name} · frets {current.lo}–{current.hi}
            </span>
          )}
        </div>
        <p className="hint">
          {scale.about}
          {scale.character && (
            <>
              {' '}
              Color note: <b className="g-tension-text">{scale.character}</b>.
            </>
          )}
        </p>
      </section>

      <Fretboard marks={marks} pulse={pulse} high={15} onNote={(s, f) => ensureGuitar().then(() => pluck(fretMidi(s, f), 1.5))} />
      <div className="legend g-legend">
        <span className="g-root">Root</span>
        {arp && <span className="g-guide">Chord tones</span>}
        {scale.character && <span className="g-tension">Color note ({scale.character})</span>}
        <span className="g-scale">Scale</span>
        <span>Click any fret to hear it</span>
      </div>

      <section className="panel steps">
        <h2>How to practice scales</h2>
        <ol>
          {TIPS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
      </section>
    </>
  );
}
