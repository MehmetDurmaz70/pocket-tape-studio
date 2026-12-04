# PT-01 // Pocket Tape Studio

**Live Demo:** https://pocket-tape-studio.onrender.com/

A hardware-inspired 4-track lo-fi beatmaker and cassette synth built with React, TypeScript, Vite, Tailwind CSS, and the Web Audio API.

## Features
- **Pure Web Audio Engine**: Synthesized kick, snare, closed/open hi-hat, polyphonic Rhodes chords, vinyl crackle, rain ambience, tape wobble, and warmth filter (no external audio files).
- **16-Step Sequencer**: Per-track level & mute, 4 musical chord scales, right-click chord/open-hat cycling, musical groove generator, and undo history.
- **Live 1-Octave Synth Keyboard**: Playable via mouse/touch or computer keyboard (`A–K`, `Space` for Play/Stop, `Ctrl+Z` for Undo).
- **Performance FX**: Momentary `TAPE STOP`, `RADIO`, and `STUTTER` switches with a live oscilloscope OLED display.
- **Tape Shelf**: Save custom tapes in `localStorage` or share/import beats using compact `PT01:` codes.

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```
