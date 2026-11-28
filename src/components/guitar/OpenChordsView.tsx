import { useEffect, useMemo, useRef, useState } from 'react';
import { ensureGuitar, playChanges, pluck, strum } from '../../audio/guitar';
import { fretMidi, roleOf } from '../../guitar/fretboard';
import { OPEN_CHORDS, OPEN_FAMILIES, openShape } from '../../guitar/shapes';
import { ChordDiagram } from '../ChordDiagram';
import { Fretboard } from '../Fretboard';
import { LabelMode, RoleLegend, mutedStrings, shapeMarks } from './common';

const ALL = OPEN_CHORDS.map((o) => ({ ...o, ...openShape(o) }));

export function OpenChordsView({ labels, visible }: { labels: LabelMode; visible: boolean }) {
  const [sel, setSel] = useState('C');
  const [a, setA] = useState('C');
  const [b, setB] = useState('G');
  const [bpm, setBpm] = useState(60);
  const [beatsEach, setBeatsEach] = useState(4);
  const [oneMinute, setOneMinute] = useState(true);
  const [run, setRun] = useState<{ chord: number; beat: number; changes: number; left: number } | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const timerRef = useRef<number | undefined>();

  const chosen = ALL.find((x) => x.symbol === sel)!;
  const marks = useMemo(() => shapeMarks(chosen.shape, labels), [chosen, labels]);

  const stop = () => {
    stopRef.current?.();
    stopRef.current = null;
    clearInterval(timerRef.current);
    setRun((r) => (r ? { ...r, left: 0 } : r));
  };
  useEffect(() => {
    if (!visible) stop();
  }, [visible]);
  useEffect(() => () => stop(), []);

  const start = async () => {
    stop();
    await ensureGuitar();
    const pair = [ALL.find((x) => x.symbol === a)!.shape, ALL.find((x) => x.symbol === b)!.shape];
    let last = -1;
    setRun({ chord: 0, beat: 0, changes: 0, left: 60 });
    stopRef.current = playChanges(pair, bpm, beatsEach, (chord, beat) => {
      setRun((r) => (r ? { ...r, chord, beat, changes: r.changes + (beat === 0 && last !== -1 && chord !== last ? 1 : 0) } : r));
      if (beat === 0) last = chord;
    });
    if (oneMinute) {
      const t0 = Date.now();
      timerRef.current = window.setInterval(() => {
        const left = Math.max(0, 60 - Math.floor((Date.now() - t0) / 1000));
        setRun((r) => (r ? { ...r, left } : r));
        if (left === 0) {
          stopRef.current?.();
          stopRef.current = null;
          clearInterval(timerRef.current);
        }
      }, 250);
    }
  };

  const running = !!stopRef.current && !!run;
  const pairShapes = [a, b].map((s) => ALL.find((x) => x.symbol === s)!);

  return (
    <>
      <section className="panel">
        <p className="hint">
          You already know these shapes. Now read them as theory: which string carries the 3rd, which the 7th, and which one finger turns one chord
          into another (A → Am → A7 → Amaj7 → Asus2). Click a chord to hear it.
        </p>
      </section>

      <div className="g-split">
        <div>
          <Fretboard marks={marks} muted={mutedStrings(chosen.shape)} high={5} onNote={(s, f) => ensureGuitar().then(() => pluck(fretMidi(s, f), 1.5))} />
          <RoleLegend />
          <section className="panel detail">
            <h2>
              {chosen.symbol} <span>{chosen.family}</span>
            </h2>
            <p className="notelist">
              {chosen.shape.frets.map((f, s) =>
                f >= 0 ? (
                  <span key={s} className={`g-${roleOf(chosen.shape.labels[s])}`}>
                    <b>{chosen.shape.labels[s]}</b> {chosen.shape.names[s]}
                  </span>
                ) : null,
              )}
            </p>
            {chosen.tip && <p className="reharm-note">{chosen.tip}</p>}
          </section>
        </div>

        <section className="panel">
          <h2>One-minute changes</h2>
          <p className="hint">Switch between two chords in time for a minute and count the clean changes. Do it daily with the pairs that trip you up.</p>
          <div className="row wrap">
            {[
              [a, setA],
              [b, setB],
            ].map(([v, set], i) => (
              <select key={i} value={v as string} onChange={(e) => (set as (s: string) => void)(e.target.value)} style={{ width: 'auto' }}>
                {ALL.map((x) => (
                  <option key={x.symbol}>{x.symbol}</option>
                ))}
              </select>
            ))}
            <select value={beatsEach} onChange={(e) => setBeatsEach(+e.target.value)} style={{ width: 'auto' }}>
              <option value={4}>every 4 beats</option>
              <option value={2}>every 2 beats</option>
              <option value={1}>every beat</option>
            </select>
          </div>
          <div className="row wrap">
            <label className="tempo">
              {bpm} bpm
              <input type="range" min={40} max={160} value={bpm} onChange={(e) => setBpm(+e.target.value)} />
            </label>
            <label className="check">
              <input type="checkbox" checked={oneMinute} onChange={(e) => setOneMinute(e.target.checked)} />
              Stop after 60 s
            </label>
            <button className="primary" onClick={() => (running && run!.left > 0 ? stop() : start())}>
              {running && run!.left > 0 ? '■ Stop' : '▶ Start'}
            </button>
          </div>
          <div className="changes">
            {pairShapes.map((x, i) => (
              <ChordDiagram
                key={i}
                shape={x.shape}
                title={x.symbol}
                active={!!run && run.left > 0 && run.chord === i}
                onClick={() => ensureGuitar().then(() => strum(x.shape.midis))}
              />
            ))}
            {run && (
              <div className="change-count">
                <div className="beats">
                  {Array.from({ length: beatsEach }, (_, i) => (
                    <span key={i} className={run.left > 0 && run.beat === i ? 'on' : ''} />
                  ))}
                </div>
                <b>{run.changes}</b> changes
                {oneMinute && <small>{run.left > 0 ? `${run.left}s left` : 'Done. Try to beat it tomorrow.'}</small>}
              </div>
            )}
          </div>
        </section>
      </div>

      {OPEN_FAMILIES.map((fam) => (
        <section key={fam} className="panel">
          <h3>{fam}</h3>
          <div className="diagrams">
            {ALL.filter((x) => x.family === fam).map((x) => (
              <ChordDiagram
                key={x.symbol}
                shape={x.shape}
                title={x.symbol}
                labels={labels}
                active={x.symbol === sel}
                onClick={() => {
                  setSel(x.symbol);
                  ensureGuitar().then(() => strum(x.shape.midis));
                }}
              />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
