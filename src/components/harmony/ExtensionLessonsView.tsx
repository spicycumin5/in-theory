import { useEffect, useMemo, useRef, useState } from 'react';
import { ensureGuitar, pluck, stopGuitar, strum } from '../../audio/guitar';
import { ensureAudio, playArpeggio, playChord, playSequence } from '../../audio/player';
import { fretMidi } from '../../guitar/fretboard';
import { findShapes, voiceGuitarProgression } from '../../guitar/shapes';
import { shapeVoicing } from '../../guitar/voicing';
import { chordSymbol } from '../../theory/chords';
import {
  EXT_GROUPS,
  EXT_LESSONS,
  chordName,
  contextOf,
  degreeRows,
  extLessonChords,
  playableVoicings,
  stackedVoicing,
} from '../../theory/extensions';
import { Voicing } from '../../theory/voicings';
import { ChordDiagram } from '../ChordDiagram';
import { Fretboard } from '../Fretboard';
import { KeyMark, Keyboard } from '../Keyboard';
import { RoleLegend, mutedStrings, shapeMarks } from '../guitar/common';
import { Instrument, Tips } from './InversionsView';

const TIPS = [
  'Play each chord as "all notes" first and say the degrees out loud as you go up: 1, 3, 5, 7, 9…',
  'Then switch to the playable voicing. Notice which notes were dropped (usually the 5th, often the root) and that the chord still sounds like itself.',
  'Play the chord in context. Then swap it for the plain 7th chord and listen to what the extension added.',
  'Move the lesson to another root. The degrees stay the same, only the note names change.',
  'In the Progression Lab, type a progression with plain 7ths and add one extension per chord using the rules here.',
];

type View = 'stacked' | 'playable';

export function ExtensionLessonsView({ rootName, instrument, visible }: { rootName: string; instrument: Instrument; visible: boolean }) {
  const [lessonId, setLessonId] = useState(EXT_LESSONS[0].id);
  const [view, setView] = useState<View>('stacked');
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState<{ what: 'steps' | 'ctx'; i: number } | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  const lesson = EXT_LESSONS.find((l) => l.id === lessonId)!;
  const chords = useMemo(() => extLessonChords(lesson, rootName), [lesson, rootName]);
  const guitar = instrument === 'guitar';

  const stop = () => {
    stopRef.current?.();
    stopRef.current = null;
    setPlaying(null);
  };
  useEffect(() => {
    stop();
    setSelected(0);
  }, [lessonId]);
  useEffect(stop, [rootName, instrument, view]);
  useEffect(() => {
    if (!visible) stop();
  }, [visible]);

  const active = playing?.what === 'steps' ? playing.i : Math.min(selected, chords.length - 1);
  const chord = chords[active];
  const step = lesson.steps[active];
  const prev = active > 0 ? chords[active - 1] : undefined;
  const rows = useMemo(() => degreeRows(chord, prev), [chord, prev]);

  // Piano voicings for the lesson's chords.
  const pianoVoicings = useMemo<Voicing[]>(
    () => (view === 'stacked' ? chords.map(stackedVoicing) : playableVoicings(chords)),
    [view, chords],
  );
  // Guitar: a few grips for the current chord.
  const grips = useMemo(() => (guitar ? findShapes(chord, 3, true) : []), [guitar, chord]);
  const [gripIdx, setGripIdx] = useState(0);
  useEffect(() => setGripIdx(0), [chord]);
  const grip = grips[Math.min(gripIdx, grips.length - 1)];

  const ctx = useMemo(() => (step ? contextOf(step, rootName) : null), [step, rootName]);
  const ctxVoicings = useMemo<Voicing[]>(() => {
    if (!ctx) return [];
    return guitar ? voiceGuitarProgression(ctx.chords, { noOpen: true, motionWeight: 0.3 }).map(shapeVoicing) : playableVoicings(ctx.chords);
  }, [ctx, guitar]);

  const sound = async (midis: number[], arp = false) => {
    if (guitar) {
      await ensureGuitar();
      strum(midis, arp ? { spread: 0.18, dur: 2.5 } : {});
    } else {
      await ensureAudio();
      if (arp) playArpeggio(midis);
      else playChord(midis);
    }
  };

  const run = async (what: 'steps' | 'ctx', voicings: Voicing[], bpm: number) => {
    stop();
    const steps = voicings.map((v) => ({ midis: v.notes.map((n) => n.midi), beats: 4 }));
    const onStep = (i: number | null) => setPlaying(i === null ? null : { what, i });
    if (guitar) {
      await ensureGuitar();
      stopRef.current = playSequence(steps, bpm, false, onStep, (m, d) => strum(m, { dur: d + 0.5 }), stopGuitar);
    } else {
      await ensureAudio();
      stopRef.current = playSequence(steps, bpm, false, onStep);
    }
  };

  const lessonVoicings = guitar ? chords.map((c) => shapeVoicing(findShapes(c, 1, true)[0])) : pianoVoicings;
  const current = guitar ? (grip ? shapeVoicing(grip) : undefined) : pianoVoicings[active];

  const select = (i: number) => {
    setSelected(i);
    if (!playing) {
      const v = guitar ? shapeVoicing(findShapes(chords[i], 1, true)[0]) : pianoVoicings[i];
      sound(v.notes.map((n) => n.midi));
    }
  };

  const keyMarks = useMemo(() => {
    const m = new Map<number, KeyMark>();
    const isNew = new Set(rows.filter((r) => r.isNew).map((r) => r.degree as string));
    for (const n of current?.notes ?? []) m.set(n.midi, { label: n.label === 'R' ? '1' : n.label, hand: n.isBass ? 'L' : 'R', common: isNew.has(n.label) });
    return m;
  }, [current, rows]);

  const ctxActive = playing?.what === 'ctx' ? playing.i : null;
  const shownDegrees = new Set(current?.notes.map((n) => (n.label === 'R' ? '1' : n.label)));
  const dropped = rows.filter((r) => !shownDegrees.has(r.degree));

  return (
    <div className="layout">
      <aside>
        <section className="panel">
          {EXT_GROUPS.map((g) => (
            <div key={g} className="lesson-group">
              <h3>{g}</h3>
              {EXT_LESSONS.filter((l) => l.group === g).map((l) => (
                <button key={l.id} className={`lesson ${l.id === lessonId ? 'on' : ''}`} onClick={() => setLessonId(l.id)}>
                  {l.title}
                </button>
              ))}
            </div>
          ))}
        </section>
      </aside>

      <main>
        <section className="panel">
          <h2>{lesson.title}</h2>
          <p className="hint">{lesson.about}</p>
          <p className="reharm-note">
            <b>Rule of thumb:</b> {lesson.rule}
          </p>
        </section>

        <div className="transport">
          <button className="primary" onClick={() => (playing?.what === 'steps' ? stop() : run('steps', lessonVoicings, 60))}>
            {playing?.what === 'steps' ? '■ Stop' : '▶ Play the chords'}
          </button>
          {!guitar && (
            <div className="seg">
              <button className={view === 'stacked' ? 'on' : ''} onClick={() => setView('stacked')}>
                All notes stacked
              </button>
              <button className={view === 'playable' ? 'on' : ''} onClick={() => setView('playable')}>
                Playable voicing
              </button>
            </div>
          )}
          <span className="keyinfo">{chords.length} chords · • marks notes that are new since the previous chord</span>
        </div>

        <div className="ctx-strip">
          {chords.map((c, i) => (
            <button key={i} className={`card ${i === active ? 'active' : ''}`} onClick={() => select(i)}>
              <span className="symbol">{chordSymbol(c)}</span>
              <span className="roman">{chordName(c)}</span>
            </button>
          ))}
        </div>

        {guitar ? (
          <>
            <div className="diagrams">
              {grips.map((g, i) => (
                <ChordDiagram
                  key={i}
                  shape={g}
                  title={chordSymbol(chord)}
                  subtitle={g.labels.filter(Boolean).join('-')}
                  active={g === grip}
                  onClick={() => {
                    setGripIdx(i);
                    sound(g.midis);
                  }}
                />
              ))}
            </div>
            <Fretboard
              marks={shapeMarks(grip, 'degree')}
              muted={mutedStrings(grip)}
              high={15}
              onNote={(s, f) => ensureGuitar().then(() => pluck(fretMidi(s, f), 1.5))}
            />
            <RoleLegend />
          </>
        ) : (
          <Keyboard low={36} high={88} marks={keyMarks} held={new Set()} judge={false} onKey={(m) => ensureAudio().then(() => playChord([m], 1))} />
        )}

        <section className="panel detail">
          <h2>
            {chordSymbol(chord)} <span>{chordName(chord)}</span>
          </h2>
          <p className="formula">{rows.map((r) => r.degree).join(' ')}</p>
          <table className="degree-table">
            <thead>
              <tr>
                <th>Degree</th>
                <th>Note</th>
                <th>Interval</th>
                <th>Role</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.degree} className={r.isNew ? 'new' : ''}>
                  <td>
                    <b>{r.degree}</b>
                    {r.isNew && <span className="new-tag">new</span>}
                  </td>
                  <td>{r.note}</td>
                  <td>
                    {r.interval}
                    {r.alias && <small> {r.alias}</small>}
                  </td>
                  <td>{r.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {dropped.length > 0 && (
            <p className="hint">
              Left out of this voicing: {dropped.map((r) => r.degree).join(', ')}. {dropped.some((r) => r.degree === '5' || r.degree === '1') ? 'The 5th and root are the first notes to go; the bass usually has the root anyway.' : ''}
            </p>
          )}
          <div className="row">
            <button onClick={() => current && sound(current.notes.map((n) => n.midi))}>▶ Chord</button>
            <button onClick={() => current && sound(current.notes.map((n) => n.midi), true)}>Arpeggiate</button>
          </div>
          <p className="reharm-note">{step.note}</p>
        </section>

        {ctx && (
          <section className="panel">
            <div className="row wrap">
              <h2 style={{ margin: 0 }}>Hear it in context</h2>
              <button className="primary" onClick={() => (playing?.what === 'ctx' ? stop() : run('ctx', ctxVoicings, 72))}>
                {playing?.what === 'ctx' ? '■ Stop' : '▶ Play'}
              </button>
            </div>
            <div className="ctx-strip ext-ctx">
              {ctx.chords.map((c, i) => (
                <button
                  key={i}
                  className={`card ${ctxActive === i ? 'active' : ''} ${ctx.focus.includes(i) ? 'changed' : ''}`}
                  onClick={() => ctxVoicings[i] && sound(ctxVoicings[i].notes.map((n) => n.midi))}
                >
                  <span className="symbol">{chordSymbol(c)}</span>
                  <span className="roman">{ctx.focus.includes(i) ? 'this lesson' : ' '}</span>
                </button>
              ))}
            </div>
            {step.ctxNote && <p className="hint">Listen for: {step.ctxNote}</p>}
          </section>
        )}

        {rootName !== 'C' && <p className="hint">Note names in the explanations are for C; the degrees and rules are the same on {rootName}.</p>}

        <Tips tips={TIPS} />
      </main>
    </div>
  );
}
