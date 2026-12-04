import type { ScaleDefinition, ScaleId } from '../types/studio';

export const SCALES: Record<ScaleId, ScaleDefinition> = {
  'lofi-minor': {
    id: 'lofi-minor',
    name: 'Lo-Fi Min7',
    shortName: 'D MIN9',
    rootMidi: 62,
    chords: [
      [50, 57, 60, 64, 65], // Dm9
      [55, 59, 62, 65, 69], // G13-ish
      [48, 55, 59, 62, 64], // Cmaj9
      [45, 52, 55, 59, 60], // Am9
    ],
    chordNames: ['Dm9', 'G9', 'Cmaj9', 'Am9'],
    keyboardMidis: [62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74],
  },
  'neo-soul': {
    id: 'neo-soul',
    name: 'Neo-Soul',
    shortName: 'F MAJ9',
    rootMidi: 65,
    chords: [
      [53, 57, 60, 64, 67], // Fmaj9
      [52, 55, 59, 62, 66], // Em9
      [50, 53, 57, 60, 64], // Dm9
      [48, 52, 55, 59, 62], // Cmaj9
    ],
    chordNames: ['Fmaj9', 'Em9', 'Dm9', 'Cmaj9'],
    keyboardMidis: [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72],
  },
  'midnight-jazz': {
    id: 'midnight-jazz',
    name: 'Midnight Jazz',
    shortName: 'Eb MAJ7',
    rootMidi: 63,
    chords: [
      [51, 55, 58, 62, 65], // Ebmaj9
      [48, 51, 55, 58, 62], // Cm9
      [53, 56, 60, 63, 67], // Fm9
      [46, 53, 56, 60, 62], // Bb9
    ],
    chordNames: ['Ebmaj9', 'Cm9', 'Fm9', 'Bb9'],
    keyboardMidis: [63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75],
  },
  'city-pop': {
    id: 'city-pop',
    name: 'City Pop',
    shortName: 'A MAJ9',
    rootMidi: 69,
    chords: [
      [50, 57, 61, 64, 66], // Dmaj9
      [52, 59, 62, 66, 68], // E9
      [49, 56, 59, 63, 64], // C#m9
      [54, 57, 61, 64, 68], // F#m9
    ],
    chordNames: ['Dmaj9', 'E9', 'C#m9', 'F#m9'],
    keyboardMidis: [61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73],
  },
};

export const SCALE_LIST: ScaleDefinition[] = [
  SCALES['lofi-minor'],
  SCALES['neo-soul'],
  SCALES['midnight-jazz'],
  SCALES['city-pop'],
];

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}
