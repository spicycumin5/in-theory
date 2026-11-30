import { useEffect, useState } from 'react';
import { ContextView } from './harmony/ContextView';
import { ExtensionLessonsView } from './harmony/ExtensionLessonsView';
import { Instrument, InversionsView } from './harmony/InversionsView';
import { KeyPicker } from './guitar/common';

type Mode = 'inversions' | 'context' | 'extensions';

const PREFS_KEY = 'intheory.harmony';

interface Prefs {
  mode: Mode;
  instrument: Instrument;
  key: string;
}

function loadPrefs(): Prefs {
  const d: Prefs = { mode: 'inversions', instrument: 'piano', key: 'C' };
  try {
    return { ...d, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') };
  } catch {
    return d;
  }
}

export function Harmony({ visible }: { visible: boolean }) {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const set = (p: Partial<Prefs>) => setPrefs((x) => ({ ...x, ...p }));
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Storage unavailable; preferences last for this session only.
    }
  }, [prefs]);
  const { mode, instrument, key } = prefs;

  return (
    <div className="guitar" hidden={!visible}>
      <section className="panel">
        <div className="row wrap">
          <button className={mode === 'inversions' ? 'on' : ''} onClick={() => set({ mode: 'inversions' })}>
            Inversions
          </button>
          <button className={mode === 'context' ? 'on' : ''} onClick={() => set({ mode: 'context' })}>
            Progressions in context
          </button>
          <button className={mode === 'extensions' ? 'on' : ''} onClick={() => set({ mode: 'extensions' })}>
            Chord extensions
          </button>
          <span className="sep" />
          <div className="seg">
            <button className={instrument === 'piano' ? 'on' : ''} onClick={() => set({ instrument: 'piano' })}>
              Piano
            </button>
            <button className={instrument === 'guitar' ? 'on' : ''} onClick={() => set({ instrument: 'guitar' })}>
              Guitar
            </button>
          </div>
        </div>
        <KeyPicker value={key} onChange={(k) => set({ key: k })} label={mode === 'context' ? 'Key' : 'Root'} />
      </section>

      {mode === 'inversions' ? (
        <InversionsView rootName={key} instrument={instrument} visible={visible} />
      ) : mode === 'extensions' ? (
        <ExtensionLessonsView rootName={key} instrument={instrument} visible={visible} />
      ) : (
        <ContextView keyName={key} instrument={instrument} visible={visible} />
      )}
    </div>
  );
}
