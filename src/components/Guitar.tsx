import { useEffect, useState } from 'react';
import { CagedView } from './guitar/CagedView';
import { ExtensionsView } from './guitar/ExtensionsView';
import { KeyPicker, LabelMode } from './guitar/common';
import { OpenChordsView } from './guitar/OpenChordsView';
import { PatternsView } from './guitar/PatternsView';
import { ScalesView } from './guitar/ScalesView';

type Mode = 'scales' | 'open' | 'caged' | 'ext' | 'patterns';

const MODES: { id: Mode; name: string; root: boolean }[] = [
  { id: 'scales', name: 'Scales on the neck', root: true },
  { id: 'open', name: 'Open chords', root: false },
  { id: 'caged', name: 'CAGED & barre shapes', root: true },
  { id: 'ext', name: 'Extensions', root: true },
  { id: 'patterns', name: 'Picking patterns', root: false },
];

const PREFS_KEY = 'intheory.guitar';

interface Prefs {
  mode: Mode;
  labels: LabelMode;
  root: string;
}

function loadPrefs(): Prefs {
  const d: Prefs = { mode: 'scales', labels: 'degree', root: 'A' };
  try {
    return { ...d, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') };
  } catch {
    return d;
  }
}

export function Guitar({ visible }: { visible: boolean }) {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const set = (p: Partial<Prefs>) => setPrefs((x) => ({ ...x, ...p }));
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Storage unavailable; preferences last for this session only.
    }
  }, [prefs]);

  const { mode, labels, root } = prefs;
  const info = MODES.find((m) => m.id === mode)!;

  return (
    <div className="guitar" hidden={!visible}>
      <section className="panel">
        <div className="row wrap">
          {MODES.map((m) => (
            <button key={m.id} className={m.id === mode ? 'on' : ''} onClick={() => set({ mode: m.id })}>
              {m.name}
            </button>
          ))}
          <span className="sep" />
          <button className={labels === 'degree' ? 'on' : ''} onClick={() => set({ labels: 'degree' })} title="Label dots with chord/scale degrees">
            Degrees
          </button>
          <button className={labels === 'note' ? 'on' : ''} onClick={() => set({ labels: 'note' })} title="Label dots with note names">
            Note names
          </button>
        </div>
        {info.root && <KeyPicker value={root} onChange={(k) => set({ root: k })} />}
      </section>

      {mode === 'scales' && <ScalesView rootName={root} labels={labels} visible={visible} />}
      {mode === 'open' && <OpenChordsView labels={labels} visible={visible} />}
      {mode === 'caged' && <CagedView rootName={root} labels={labels} />}
      {mode === 'ext' && <ExtensionsView rootName={root} labels={labels} visible={visible} />}
      {mode === 'patterns' && <PatternsView labels={labels} visible={visible} />}
    </div>
  );
}
