import { useEffect, useMemo, useRef, useState } from 'react';
import { ensureGuitar, pluck, stopGuitar, strum } from '../../audio/guitar';
import { ensureAudio, playChord, playSequence } from '../../audio/player';
import { fretMidi } from '../../guitar/fretboard';
import { degreeLabel, voiceGuitarProgression } from '../../guitar/shapes';
import { shapeVoicing } from '../../guitar/voicing';
import { chordSymbol } from '../../theory/chords';
import { LESSONS, LESSON_GROUPS, ROLE_NAMES, blockVoicings, lessonChords, voiceLed } from '../../theory/context';
import { parseNoteName } from '../../theory/notes';
import { romanLabel } from '../../theory/progressions';
import { motionCost, noteMotion, upperNotes } from '../../theory/voicings';
import { ChordDiagram } from '../ChordDiagram';
import { Fretboard } from '../Fretboard';
import { KeyMark, Keyboard } from '../Keyboard';
import { VoiceGraph } from '../VoiceGraph';
import { mutedStrings, shapeMarks } from '../guitar/common';
import { Instrument, Tips } from './InversionsView';

const TIPS = [
  'Listen first with the voicing set to "Voice-led", then "Root-position blocks". Hear the difference before you play.',
  'Play only the bass line, then only the top voice. Both should sound like melodies.',
  'Play it slowly while watching the graph: held notes stay under the same finger, steps move one finger.',
  'Move it to another key. The moves (half step up, hold, step down) stay the same, so learn the moves, not the notes.',
  'Find the same move in a song you know, then use it in your own progressions in the Progression Lab.',
];

export function ContextView({ keyName, instrument, visible }: { keyName: string; instrument: Instrument; visible: boolean }) {
  const [lessonId, setLessonId] = useState(LESSONS[0].id);
  const [led, setLed] = useState(true);
  const [loop, setLoop] = useState(false);
  const lesson = LESSONS.find((l) => l.id === lessonId)!;
  const [bpm, setBpm] = useState(lesson.bpm);
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState<number | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  const chords = useMemo(() => lessonChords(lesson, keyName), [lesson, keyName]);
  const guitar = instrument === 'guitar';
  const shapes = useMemo(() => (guitar ? voiceGuitarProgression(chords, { motionWeight: 0.5 }) : []), [guitar, chords]);
  const voicings = useMemo(
    () => (guitar ? shapes.map(shapeVoicing) : led ? voiceLed(chords) : blockVoicings(chords)),
    [guitar, shapes, led, chords],
  );

  const stop = () => {
    stopRef.current?.();
    stopRef.current = null;
  };
  useEffect(stop, [voicings, bpm, loop]);
  useEffect(() => {
    setSelected(0);
    setBpm(lesson.bpm);
  }, [lessonId]);
  useEffect(() => {
    if (!visible) stop();
  }, [visible]);

  const play = async () => {
    stop();
    const steps = voicings.map((v) => ({ midis: v.notes.map((n) => n.midi), beats: 4 }));
    if (guitar) {
      await ensureGuitar();
      stopRef.current = playSequence(steps, bpm, loop, setPlaying, (m, d) => strum(m, { dur: d + 0.5 }), stopGuitar);
    } else {
      await ensureAudio();
      stopRef.current = playSequence(steps, bpm, loop, setPlaying);
    }
  };

  const playOne = async (i: number) => {
    const midis = voicings[i]?.notes.map((n) => n.midi) ?? [];
    if (guitar) {
      await ensureGuitar();
      strum(midis);
    } else {
      await ensureAudio();
      playChord(midis);
    }
  };

  const select = (i: number) => {
    setSelected(i);
    if (playing === null) playOne(i);
  };

  const active = playing ?? Math.min(selected, chords.length - 1);
  const v = voicings[active];
  const step = lesson.steps[active];
  const tonic = parseNoteName(keyName)!;

  const keyMarks = useMemo(() => {
    const m = new Map<number, KeyMark>();
    if (!v) return m;
    const motion = noteMotion(voicings[active - 1], v);
    v.notes.forEach((n) => m.set(n.midi, { label: n.isBass ? degreeLabel(chords[active], n.midi) ?? n.label : n.label, hand: n.isBass ? 'L' : 'R', common: motion.get(n.midi) === 'common' }));
    return m;
  }, [v, voicings, active, chords]);

  const total = voicings.slice(1).reduce((s, x, i) => s + motionCost(upperNotes(voicings[i]), upperNotes(x)), 0);

  return (
    <div className="layout">
      <aside>
        <section className="panel">
          {LESSON_GROUPS.map((g) => (
            <div key={g} className="lesson-group">
              <h3>{g}</h3>
              {LESSONS.filter((l) => l.group === g).map((l) => (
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
          <p className="reharm-note">Listen for: {lesson.listen}</p>
        </section>

        <div className="transport">
          <button className="primary" onClick={() => (playing !== null ? stop() : play())}>
            {playing !== null ? '■ Stop' : '▶ Play'}
          </button>
          <label className="check">
            <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />
            Loop
          </label>
          <label className="tempo">
            {bpm} bpm
            <input type="range" min={40} max={140} value={bpm} onChange={(e) => setBpm(+e.target.value)} />
          </label>
          {!guitar && (
            <div className="seg">
              <button className={led ? 'on' : ''} onClick={() => setLed(true)}>
                Voice-led
              </button>
              <button className={!led ? 'on' : ''} onClick={() => setLed(false)}>
                Root-position blocks
              </button>
            </div>
          )}
          <span className="keyinfo">
            Upper voices move <b>{total}</b> semitones in total
          </span>
        </div>

        <div className="ctx-strip">
          {chords.map((c, i) => (
            <button key={i} className={`card ${i === active ? 'active' : ''}`} onClick={() => select(i)}>
              <span className={`role role-${lesson.steps[i].role}`}>{ROLE_NAMES[lesson.steps[i].role]}</span>
              <span className="symbol">{chordSymbol(c)}</span>
              <span className="roman">{romanLabel(c, tonic)}</span>
            </button>
          ))}
        </div>

        <section className="panel">
          <VoiceGraph chords={chords} voicings={voicings} active={active} onSelect={select} />
        </section>

        {guitar ? (
          <div className="lab-guitar">
            {shapes[active] && <ChordDiagram shape={shapes[active]} title={chordSymbol(chords[active])} onClick={() => playOne(active)} />}
            <Fretboard
              marks={shapeMarks(shapes[active], 'degree')}
              muted={mutedStrings(shapes[active])}
              high={12}
              onNote={(s, f) => ensureGuitar().then(() => pluck(fretMidi(s, f), 1.5))}
            />
          </div>
        ) : (
          <Keyboard low={36} high={84} marks={keyMarks} held={new Set()} judge={false} onKey={(m) => ensureAudio().then(() => playChord([m], 1))} />
        )}

        {step && (
          <section className="panel detail">
            <h2>
              {chordSymbol(chords[active])} <span>{ROLE_NAMES[step.role]}</span>
            </h2>
            <p className="reharm-note">{step.note}</p>
            {keyName !== 'C' && <p className="hint">Note names in the explanations are for the key of C; the moves are the same in {keyName}.</p>}
          </section>
        )}

        <Tips tips={TIPS} />
      </main>
    </div>
  );
}
