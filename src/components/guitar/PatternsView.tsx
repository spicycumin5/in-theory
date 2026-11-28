import { useEffect, useMemo, useRef, useState } from 'react';
import { PatternTick, ensureGuitar, playPattern, strum } from '../../audio/guitar';
import { STRINGS, STRING_NAMES, posKey } from '../../guitar/fretboard';
import { PATTERNS, hitStrings, hitSymbol, patternById } from '../../guitar/patterns';
import { voiceGuitarProgression } from '../../guitar/shapes';
import { Chord, chordSymbol, parseChordSymbol } from '../../theory/chords';
import { ChordDiagram } from '../ChordDiagram';
import { Fretboard } from '../Fretboard';
import { LabelMode, mutedStrings, shapeMarks } from './common';

const TIPS = [
  'Start at half tempo on one chord. Loop it until the picking hand runs without you thinking about it.',
  'Fingerstyle: the thumb (p) owns the three bass strings; i, m, a each own one treble string. Don’t let fingers wander.',
  'Strumming: keep the arm swinging down-up on every 8th note, even through the rests. Rhythm comes from which strokes you miss.',
  'Then add chord changes. Change on the last 8th of the bar (play it as an open string if you have to) so beat 1 lands on time.',
  'Speed up 5 bpm at a time, and only once it feels easy.',
];

function parseLine(text: string): { chords: Chord[]; errors: string[] } {
  const chords: Chord[] = [];
  const errors: string[] = [];
  for (const tok of text.split(/[\s|,]+/).filter(Boolean)) {
    const c = parseChordSymbol(tok);
    if (c) chords.push(c);
    else errors.push(tok);
  }
  return { chords, errors };
}

export function PatternsView({ labels, visible }: { labels: LabelMode; visible: boolean }) {
  const [patternId, setPatternId] = useState('travis');
  const [text, setText] = useState('C Am F G');
  const [movable, setMovable] = useState(false);
  const [bpm, setBpm] = useState(patternById('travis').bpm);
  const [loop, setLoop] = useState(true);
  const [tick, setTick] = useState<PatternTick | null>(null);
  const [selected, setSelected] = useState(0);
  const stopRef = useRef<(() => void) | null>(null);

  const pattern = patternById(patternId);
  const parsed = useMemo(() => parseLine(text), [text]);
  const shapes = useMemo(
    () => voiceGuitarProgression(parsed.chords, { preferOpen: !movable, noOpen: movable }),
    [parsed, movable],
  );

  const stop = () => {
    stopRef.current?.();
    stopRef.current = null;
  };
  useEffect(stop, [shapes, patternId, bpm, loop]);
  useEffect(() => {
    if (!visible) stop();
  }, [visible]);
  useEffect(() => {
    if (selected >= shapes.length) setSelected(0);
  }, [shapes.length, selected]);

  const play = async () => {
    stop();
    if (!shapes.length) return;
    await ensureGuitar();
    stopRef.current = playPattern(shapes, pattern, bpm, loop, setTick);
  };

  const ci = tick?.chord ?? selected;
  const shape = shapes[ci];
  const marks = useMemo(() => shapeMarks(shape, labels), [shape, labels]);
  const pulse = useMemo(
    () => new Set(tick && shape ? tick.strings.map((s) => posKey(s, shape.frets[s])) : []),
    [tick, shape],
  );
  const counts = pattern.steps.map((_, i) =>
    i % pattern.sub === 0 ? String(i / pattern.sub + 1) : pattern.sub === 2 ? '&' : ['', 'e', '&', 'a'][i % pattern.sub],
  );

  return (
    <>
      <section className="panel">
        <div className="row wrap">
          {(['fingerstyle', 'strum'] as const).map((k) => (
            <div key={k} className="row wrap">
              <small className="g-kind">{k === 'fingerstyle' ? 'Fingerstyle' : 'Pick / strum'}</small>
              {PATTERNS.filter((p) => p.kind === k).map((p) => (
                <button
                  key={p.id}
                  className={p.id === patternId ? 'on' : ''}
                  onClick={() => {
                    setPatternId(p.id);
                    setBpm(p.bpm);
                  }}
                >
                  {p.name}
                </button>
              ))}
            </div>
          ))}
        </div>
        <p className="hint">{pattern.about}</p>
        <div className="row wrap">
          <label className="field g-prog">
            <span>Chords (one bar each)</span>
            <input value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
          </label>
          <label className="check">
            <input type="checkbox" checked={movable} onChange={(e) => setMovable(e.target.checked)} />
            Movable shapes (no open strings)
          </label>
        </div>
        {parsed.errors.length > 0 && <p className="error">Couldn’t read: {parsed.errors.join(', ')}</p>}
      </section>

      <div className="transport">
        <button className="primary" onClick={() => (tick ? stop() : play())} disabled={!shapes.length}>
          {tick ? '■ Stop' : '▶ Play'}
        </button>
        <label className="check">
          <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />
          Loop
        </label>
        <label className="tempo">
          {bpm} bpm
          <input type="range" min={40} max={180} value={bpm} onChange={(e) => setBpm(+e.target.value)} />
        </label>
        <span className="keyinfo">
          {pattern.beats}/4 · {pattern.name}
        </span>
      </div>

      <div className="diagrams">
        {shapes.map((s, i) => (
          <ChordDiagram
            key={i}
            shape={s}
            title={chordSymbol(parsed.chords[i])}
            labels={labels}
            active={i === ci}
            onClick={() => {
              setSelected(i);
              if (!tick) ensureGuitar().then(() => strum(s.midis));
            }}
          />
        ))}
      </div>

      {shape && (
        <section className="panel">
          <h3>
            {chordSymbol(parsed.chords[ci])}: the pattern as tab
          </h3>
          <div className="tab-grid" style={{ gridTemplateColumns: `28px repeat(${pattern.steps.length}, 1fr)` }}>
            <span />
            {counts.map((c, i) => (
              <span key={i} className={`t-count ${tick?.slot === i ? 'now' : ''}`}>
                {c}
              </span>
            ))}
            <span className="t-name">hand</span>
            {pattern.steps.map((hits, i) => (
              <span key={i} className={`t-hit ${tick?.slot === i ? 'now' : ''}`}>
                {hits.map(hitSymbol).join('')}
              </span>
            ))}
            {[...STRINGS].reverse().map((s) => (
              <Row key={s} s={s} frets={shape.frets} steps={pattern.steps.map((h) => new Set(h.flatMap((x) => hitStrings(shape, x))))} now={tick?.slot} />
            ))}
          </div>
          <p className="hint">p = thumb, i / m / a = index / middle / ring, ↓ ↑ = down / up strum, ✕ = muted chuck.</p>
        </section>
      )}

      <Fretboard marks={marks} muted={mutedStrings(shape)} pulse={pulse} high={movable ? 15 : 8} />

      <section className="panel steps">
        <h2>How to practice a pattern</h2>
        <ol>
          {TIPS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
      </section>
    </>
  );
}

function Row({ s, frets, steps, now }: { s: number; frets: number[]; steps: Set<number>[]; now?: number }) {
  return (
    <>
      <span className="t-name">{STRING_NAMES[s]}</span>
      {steps.map((set, i) => (
        <span key={i} className={`t-cell ${now === i ? 'now' : ''}`}>
          {set.has(s) && frets[s] >= 0 ? frets[s] : ''}
        </span>
      ))}
    </>
  );
}
