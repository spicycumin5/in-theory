# In Theory

**Live: https://in-theory-bice.vercel.app**

A browser tool for turning piano harmony knowledge into playing: voicings, voice leading, reharmonization and modal interchange, practiced on real progressions in all 12 keys.

- **Progression Lab**: pick or type a progression (chord symbols or Roman numerals), voice it in 8 styles (shells, rootless A/B, drop 2/3, quartal, upper-structure triads, neo-soul clusters) with automatic voice leading, apply reharmonizations (secondary dominants, tritone subs, minor iv, bVI, backdoor ii–V, …) and practice it on a MIDI keyboard.
- **Harmony**, on piano or guitar:
  - **Inversions:** every inversion of triads and 7th chords, as slash chords with figured bass. Guitar shows them on each string set (drop 2 for 7ths) as a ladder up the neck.
  - **Progressions in context:** guided lessons on voice leading, guide tones, passing diminished chords, stepwise bass lines, line clichés, neighbor chords, the cadential 6/4 and approach chords. A voice-leading graph shows every voice's motion, and a toggle compares the smooth version with root-position blocks.
  - **Chord extensions:** lessons on every extension and alteration (6, add9, 6/9, sus, maj7/9/13, #11, m6/m(maj7), ø and °7, 9/13, sus b9, b9/#9/b13/alt, b5 vs #11, #5 vs b13), with a degree table for each chord, all-notes and playable voicings, and the chord heard in a short progression. Rules of thumb explain which tensions fit which chord and when to raise or lower them.
- **Daily Drill**: spaced repetition over style × progression × key cards, graded from your MIDI timing (or self-graded).
- **Ear Trainer**: chord quality, function in key (incl. borrowed chords) and "what changed?" reharmonization recognition.
- **Guitar**: the same theory on the fretboard.
  - **Scales**: pentatonic boxes and 3-notes-per-string positions for the modes, harmonic/melodic minor and blues, with chord-tone and color-note highlighting.
  - **Open chords**: labeled with their degrees, plus a one-minute-changes trainer.
  - **CAGED**: all five forms of a chord linked up the neck.
  - **Extensions**: ladders that change one note at a time (7 → 9 → 13 → 7b9 → 7#9 → alt…).
  - **Picking patterns**: Travis, p-i-m-a, pinch, waltz, strums, shown as live tab.
  - **Lab view**: the Progression Lab can switch to a guitar view that picks a grip for each chord and keeps the hand in one area of the neck.

MIDI input uses the Web MIDI API (Chrome / Edge). Piano samples are the Salamander Grand via Tone.js. Guitar samples are from [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments).

## Development

```sh
npm install
npm run dev     # http://localhost:5173
npm test        # theory engine, drill scheduler, ear trainer
npm run build
```
