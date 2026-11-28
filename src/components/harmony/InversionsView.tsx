import { useEffect, useMemo, useRef, useState } from 'react';
import { ensureGuitar, pluck, stopGuitar, strum } from '../../audio/guitar';
import { ensureAudio, playArpeggio, playChord, playSequence } from '../../audio/player';
import { fretMidi, posKey, roleOf } from '../../guitar/fretboard';
import { SEVENTH_SETS, TRIAD_SETS, guitarInversions } from '../../guitar/inversions';
import { fretted, sounding } from '../../guitar/shapes';
import { chordSymbol, displaySuffix } from '../../theory/chords';
import { INV_QUALITIES, inversions } from '../../theory/inversions';
import { parseNoteName } from '../../theory/notes';
import { ChordDiagram } from '../ChordDiagram';
import { FretMark, Fretboard } from '../Fretboard';
import { KeyMark, Keyboard } from '../Keyboard';

export type Instrument = 'piano' | 'guitar';

const PIANO_TIPS = [
  'Play the inversions in a row, up and back down, with one hand. Say the bass note of each out loud.',
  'Then play C – C/E – C/G with the right hand while the left plays only the bass note of each.',
  'Pick a progression in the Progression Lab and choose, for each chord, the inversion closest to where your hand already is.',
  'Do it in all 12 keys. Inversions are the fastest way to stop your hands jumping.',
];

const GUITAR_TIPS = [
  'Start on strings 3-2-1. Find root position, then climb: each inversion sits right above the last one, and the root-position shape returns 12 frets up.',
  'Learn which string has the root in each shape. That is how you find any chord in any position.',
  'Play a I–IV–V in one area of the neck by picking the nearest inversion of each chord. The top note becomes a melody.',
  'Then repeat on the next string set down. Drop-2 seventh chords work the same way with four strings.',
];

export function InversionsView({ rootName, instrument, visible }: { rootName: string; instrument: Instrument; visible: boolean }) {
  const [suffix, setSuffix] = useState('');
  const [setId, setSetId] = useState('321');
  const [focus, setFocus] = useState<number | 'all'>('all');
  const [playing, setPlaying] = useState<number | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  const root = parseNoteName(rootName)!;
  const quality = INV_QUALITIES.find((q) => q.suffix === suffix)!;
  const piano = useMemo(() => inversions(root, suffix), [rootName, suffix]);
  const sets = quality.kind === 'triad' ? TRIAD_SETS : SEVENTH_SETS;
  const set = sets.find((s) => s.id === setId) ?? sets[0];
  const gtr = useMemo(() => guitarInversions(root, suffix, set), [rootName, suffix, set]);

  const stop = () => {
    stopRef.current?.();
    stopRef.current = null;
  };
  useEffect(() => {
    stop();
    setFocus('all');
  }, [rootName, suffix, setId, instrument]);
  useEffect(() => {
    if (!visible) stop();
  }, [visible]);

  const playRow = async () => {
    stop();
    const rows = piano.map((p) => p.notes.map((n) => n.midi));
    const steps = [...rows, rows[0].map((m) => m + 12)].map((midis) => ({ midis, beats: 2 }));
    await ensureAudio();
    stopRef.current = playSequence(steps, 72, false, setPlaying);
  };

  const playNeck = async () => {
    stop();
    await ensureGuitar();
    stopRef.current = playSequence(
      gtr.map((g) => ({ midis: g.shape.midis, beats: 2 })),
      76,
      false,
      setPlaying,
      (m, d) => strum(m, { dur: d + 0.4 }),
      stopGuitar,
    );
  };

  const marks = useMemo(() => {
    const m = new Map<string, FretMark>();
    for (const g of gtr) {
      for (const s of sounding(g.shape.frets)) {
        const k = posKey(s, g.shape.frets[s]);
        const label = g.shape.labels[s] ?? '';
        if (focus === 'all') {
          if (!m.has(k)) m.set(k, { label, cls: `inv-${g.index}` });
        } else if (g.index === focus) m.set(k, { label, cls: roleOf(label) });
        else if (!m.has(k)) m.set(k, { label: '', cls: 'ghost' });
      }
    }
    return m;
  }, [gtr, focus]);

  const pulse = useMemo(() => {
    const g = instrument === 'guitar' && playing !== null ? gtr[playing] : undefined;
    return new Set(g ? sounding(g.shape.frets).map((s) => posKey(s, g.shape.frets[s])) : []);
  }, [playing, gtr, instrument]);

  const n = quality.kind === 'triad' ? 3 : 4;

  return (
    <>
      <section className="panel">
        <div className="row wrap">
          <small className="g-kind">Triads</small>
          {INV_QUALITIES.filter((q) => q.kind === 'triad').map((q) => (
            <button key={q.suffix} className={q.suffix === suffix ? 'on' : ''} onClick={() => setSuffix(q.suffix)}>
              {q.name}
            </button>
          ))}
          <small className="g-kind">7th chords</small>
          {INV_QUALITIES.filter((q) => q.kind === 'seventh').map((q) => (
            <button key={q.suffix} className={q.suffix === suffix ? 'on' : ''} onClick={() => setSuffix(q.suffix)}>
              {q.name}
            </button>
          ))}
        </div>
        <p className="hint">
          An inversion keeps the same notes but puts a different one in the bass. The chord doesn’t change, but its weight does, and choosing
          inversions is how you make chords connect smoothly and how you write bass lines. Inversions are written as slash chords (C/E = C with E in
          the bass) or with figured-bass numbers (6, 6/4…), which name the intervals above the bass.
        </p>
      </section>

      {instrument === 'piano' ? (
        <>
          <div className="transport">
            <button className="primary" onClick={() => (playing !== null ? stop() : playRow())}>
              {playing !== null ? '■ Stop' : '▶ Play all in a row'}
            </button>
            <span className="keyinfo">
              {rootName}
              {displaySuffix(suffix)}: {n} positions
            </span>
          </div>
          <div className="inv-cards">
            {piano.map((p) => {
              const marksP = new Map<number, KeyMark>(
                p.notes.map((x, i) => [x.midi, { label: x.label, hand: i === 0 ? 'L' : 'R' }]),
              );
              return (
                <section key={p.index} className={`panel inv-card ${playing === p.index ? 'playing' : ''}`}>
                  <div className="inv-head">
                    <div>
                      <h2>{p.info.name}</h2>
                      <span className="inv-fig">figure {p.info.figure}</span>
                    </div>
                    <span className="inv-symbol">{chordSymbol(p.chord)}</span>
                  </div>
                  <Keyboard low={53} high={84} marks={marksP} held={new Set()} judge={false} onKey={(m) => ensureAudio().then(() => playChord([m], 1))} />
                  <p className="notelist">
                    {p.notes.map((x, i) => (
                      <span key={x.midi} className={i === 0 ? 'lh' : 'rh'}>
                        <b>{x.label}</b> {x.name}
                      </span>
                    ))}
                  </p>
                  <div className="row">
                    <button onClick={() => ensureAudio().then(() => playChord(p.notes.map((x) => x.midi)))}>▶ Chord</button>
                    <button onClick={() => ensureAudio().then(() => playArpeggio(p.notes.map((x) => x.midi)))}>Arpeggiate</button>
                  </div>
                  <p className="hint">{p.info.about}</p>
                </section>
              );
            })}
          </div>
          <Tips tips={PIANO_TIPS} />
        </>
      ) : (
        <>
          <section className="panel">
            <div className="row wrap">
              {sets.map((s) => (
                <button key={s.id} className={s.id === set.id ? 'on' : ''} onClick={() => setSetId(s.id)}>
                  {s.name}
                </button>
              ))}
              <span className="sep" />
              <button className={focus === 'all' ? 'on' : ''} onClick={() => setFocus('all')}>
                All
              </button>
              {piano.map((p) => (
                <button key={p.index} className={`${focus === p.index ? 'on' : ''} form-btn inv-btn-${p.index}`} onClick={() => setFocus(p.index)}>
                  {p.info.name}
                </button>
              ))}
              <button className="primary" onClick={() => (playing !== null ? stop() : playNeck())}>
                {playing !== null ? '■ Stop' : '▶ Climb the neck'}
              </button>
            </div>
            <p className="hint">
              {quality.kind === 'triad'
                ? 'Three-note triads on three adjacent strings. The inversions stack up the neck like rungs on a ladder, and the pattern repeats every 12 frets.'
                : 'Drop-2 voicings: a close 7th chord with its second-highest note dropped an octave so it fits on four adjacent strings. Four inversions climb the neck.'}
            </p>
          </section>

          <Fretboard marks={marks} pulse={pulse} high={15} onNote={(s, f) => ensureGuitar().then(() => pluck(fretMidi(s, f), 1.5))} />
          <div className="legend g-legend">
            {focus === 'all' ? (
              piano.map((p) => (
                <span key={p.index} className={`inv-${p.index}`}>
                  {p.info.name} ({chordSymbol(p.chord)})
                </span>
              ))
            ) : (
              <>
                <span className="g-root">Root</span>
                <span className="g-guide">3rd / 7th</span>
                <span className="g-chord">5th</span>
              </>
            )}
          </div>

          <section className="panel">
            <div className="diagrams">
              {gtr.map((g, i) => {
                const fr = fretted(g.shape.frets);
                return (
                  <ChordDiagram
                    key={i}
                    shape={g.shape}
                    title={chordSymbol(g.chord)}
                    subtitle={`${g.info.name} · ${fr.length ? `fret ${Math.min(...fr)}` : 'open'}`}
                    active={playing === i || (playing === null && focus === g.index)}
                    onClick={() => {
                      setFocus(g.index);
                      ensureGuitar().then(() => strum(g.shape.midis));
                    }}
                  />
                );
              })}
            </div>
            {focus !== 'all' && <p className="reharm-note">{piano[focus]?.info.about}</p>}
          </section>
          <Tips tips={GUITAR_TIPS} />
        </>
      )}
    </>
  );
}

export function Tips({ tips, title = 'How to practice this' }: { tips: string[]; title?: string }) {
  return (
    <section className="panel steps">
      <h2>{title}</h2>
      <ol>
        {tips.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ol>
    </section>
  );
}
