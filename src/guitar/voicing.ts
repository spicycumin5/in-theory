import { Voicing } from '../theory/voicings';
import { fretMidi } from './fretboard';
import { GuitarShape, shapeKey, sounding } from './shapes';

/** Present a guitar grip as a Voicing so chord strips, detail panels and the voice-leading graph can show it. */
export function shapeVoicing(s: GuitarShape): Voicing {
  return {
    variant: `${s.name} · ${shapeKey(s.frets).replace(/,/g, ' ')}`,
    notes: sounding(s.frets).map((str, i) => ({
      midi: fretMidi(str, s.frets[str]),
      label: s.labels[str] ?? '',
      name: s.names[str] ?? '',
      hand: i === 0 ? 'L' : 'R',
      isBass: i === 0,
    })),
  };
}
