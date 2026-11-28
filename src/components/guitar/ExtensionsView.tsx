import { useEffect, useMemo, useRef, useState } from 'react';
import { ensureGuitar, pluck, stopGuitar, strum } from '../../audio/guitar';
import { playSequence } from '../../audio/player';
import { fretMidi, stringLabel } from '../../guitar/fretboard';
import { LADDERS, placeLadder } from '../../guitar/shapes';
import { chordSymbol } from '../../theory/chords';
import { parseNoteName } from '../../theory/notes';
import { ChordDiagram } from '../ChordDiagram';
import { Fretboard } from '../Fretboard';
import { LabelMode, RoleLegend, mutedStrings, shapeMarks } from './common';

const FAMILIES = ['Dominant', 'Major', 'Minor'];

export function ExtensionsView({ rootName, labels, visible }: { rootName: string; labels: LabelMode; visible: boolean }) {
  const [family, setFamily] = useState('Dominant');
  const [rootString, setRootString] = useState(1);
  const [sel, setSel] = useState(0);
  const [playing, setPlaying] = useState<number | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  const ladder = LADDERS.find((l) => l.family === family && l.rootString === rootString)!;
  const rungs = useMemo(() => placeLadder(parseNoteName(rootName)!, ladder), [rootName, ladder]);
  const active = playing ?? Math.min(sel, rungs.length - 1);
  const cur = rungs[active];
  const marks = useMemo(() => shapeMarks(cur.shape, labels, cur.changed), [cur, labels]);

  const stop = () => {
    stopRef.current?.();
    stopRef.current = null;
  };
  useEffect(() => {
    stop();
    setSel(0);
  }, [family, rootString]);
  useEffect(() => {
    if (!visible) stop();
  }, [visible]);

  const playAll = async () => {
    stop();
    await ensureGuitar();
    stopRef.current = playSequence(
      rungs.map((r) => ({ midis: r.shape.midis, beats: 2 })),
      70,
      false,
      setPlaying,
      (m, d) => strum(m, { dur: d }),
      stopGuitar,
    );
  };

  const changedText = [...cur.changed]
    .map((s) => {
      const prev = rungs[active - 1]?.shape;
      const from = prev && prev.frets[s] >= 0 ? prev.labels[s] : 'muted';
      const to = cur.shape.frets[s] >= 0 ? cur.shape.labels[s] : 'muted';
      return `${stringLabel(s)}: ${from} → ${to}`;
    })
    .join(' · ');

  return (
    <>
      <section className="panel">
        <div className="row wrap">
          {FAMILIES.map((f) => (
            <button key={f} className={f === family ? 'on' : ''} onClick={() => setFamily(f)}>
              {f}
            </button>
          ))}
          <span className="sep" />
          {[1, 0].map((s) => (
            <button key={s} className={s === rootString ? 'on' : ''} onClick={() => setRootString(s)}>
              Root on {s === 1 ? '5th' : '6th'} string
            </button>
          ))}
          <button className="primary" onClick={() => (playing !== null ? stop() : playAll())}>
            {playing !== null ? '■ Stop' : '▶ Play the ladder'}
          </button>
        </div>
        <p className="hint">
          Extensions are the notes above the 7th: 9 (= 2), 11 (= 4) and 13 (= 6). On guitar you can't play every chord tone, so you trade: drop the 5th
          (it adds nothing), sometimes the root (the bass player has it), and keep the 3rd and 7th, which say what kind of chord it is. Each step below
          moves only one or two notes. Watch the ringed dots.
        </p>
      </section>

      <div className="ladder">
        {rungs.map((r, i) => (
          <ChordDiagram
            key={i}
            shape={r.shape}
            title={chordSymbol(r.chord)}
            changed={r.changed}
            labels={labels}
            active={i === active}
            onClick={() => {
              setSel(i);
              ensureGuitar().then(() => strum(r.shape.midis));
            }}
          />
        ))}
      </div>

      <Fretboard marks={marks} muted={mutedStrings(cur.shape)} high={15} onNote={(s, f) => ensureGuitar().then(() => pluck(fretMidi(s, f), 1.5))} />
      <RoleLegend />

      <section className="panel detail">
        <h2>
          {chordSymbol(cur.chord)} <span>{cur.shape.labels.filter(Boolean).join('-')}</span>
        </h2>
        {changedText && <p className="formula">Changed from {chordSymbol(rungs[active - 1].chord)}: {changedText}</p>}
        <p className="reharm-note">{cur.rung.tip}</p>
      </section>
    </>
  );
}
