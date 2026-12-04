import type { PatternGrid, TapeSnapshot } from '../types/studio';

export const PRESET_TAPES: TapeSnapshot[] = [
  {
    id: 'preset-late-night',
    name: '01 / LATE NIGHT',
    bpm: 82,
    swing: 0.22,
    scale: 'lofi-minor',
    pattern: {
      kick:  [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      hat:   [1, 0, 1, 0, 1, 0, 2, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      keys:  [1, 0, 0, 0, 0, 0, 2, 0, 3, 0, 0, 0, 0, 0, 4, 0],
    },
    levels: { kick: 0.9, snare: 0.82, hat: 0.65, keys: 0.85 },
    mutes: { kick: false, snare: false, hat: false, keys: false },
    fx: { warmth: 0.36, wobble: 0.32, dust: 0.3, rain: 0.12, volume: 0.82 },
  },
  {
    id: 'preset-rainy-ferry',
    name: '02 / RAINY FERRY',
    bpm: 74,
    swing: 0.16,
    scale: 'midnight-jazz',
    pattern: {
      kick:  [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hat:   [1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 2, 0],
      keys:  [1, 0, 0, 0, 2, 0, 0, 0, 3, 0, 0, 0, 4, 0, 0, 0],
    },
    levels: { kick: 0.85, snare: 0.72, hat: 0.52, keys: 0.92 },
    mutes: { kick: false, snare: false, hat: false, keys: false },
    fx: { warmth: 0.52, wobble: 0.45, dust: 0.24, rain: 0.52, volume: 0.82 },
  },
  {
    id: 'preset-cafe-swing',
    name: '03 / CAFE SWING',
    bpm: 94,
    swing: 0.34,
    scale: 'neo-soul',
    pattern: {
      kick:  [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0],
      hat:   [1, 1, 2, 0, 1, 0, 1, 1, 1, 0, 2, 0, 1, 1, 1, 0],
      keys:  [1, 0, 0, 2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 4, 0, 0],
    },
    levels: { kick: 0.92, snare: 0.85, hat: 0.68, keys: 0.84 },
    mutes: { kick: false, snare: false, hat: false, keys: false },
    fx: { warmth: 0.28, wobble: 0.24, dust: 0.35, rain: 0.0, volume: 0.82 },
  },
  {
    id: 'preset-3am-loop',
    name: '04 / 3AM LOOP',
    bpm: 108,
    swing: 0.1,
    scale: 'city-pop',
    pattern: {
      kick:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hat:   [1, 0, 1, 0, 1, 0, 2, 0, 1, 0, 1, 0, 1, 0, 2, 1],
      keys:  [1, 0, 0, 1, 0, 0, 2, 0, 0, 0, 3, 0, 0, 0, 4, 0],
    },
    levels: { kick: 0.94, snare: 0.86, hat: 0.7, keys: 0.88 },
    mutes: { kick: false, snare: false, hat: false, keys: false },
    fx: { warmth: 0.2, wobble: 0.22, dust: 0.18, rain: 0.0, volume: 0.82 },
  },
  {
    id: 'preset-blank',
    name: '05 / BLANK TAPE',
    bpm: 84,
    swing: 0.15,
    scale: 'lofi-minor',
    pattern: {
      kick:  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      hat:   [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      keys:  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
    levels: { kick: 0.9, snare: 0.82, hat: 0.65, keys: 0.85 },
    mutes: { kick: false, snare: false, hat: false, keys: false },
    fx: { warmth: 0.3, wobble: 0.25, dust: 0.22, rain: 0.0, volume: 0.82 },
  },
];

export function generateMusicalPattern(): PatternGrid {
  const kick = Array(16).fill(0);
  const snare = Array(16).fill(0);
  const hat = Array(16).fill(0);
  const keys = Array(16).fill(0);

  // Kick anchored on beat 1 plus tasteful syncopation
  kick[0] = 1;
  if (Math.random() > 0.35) kick[7] = 1;
  if (Math.random() > 0.3) kick[10] = 1;
  if (Math.random() > 0.55) kick[3] = 1;
  if (Math.random() > 0.65) kick[14] = 1;

  // Classic backbeat snare + optional ghost note
  snare[4] = 1;
  snare[12] = 1;
  if (Math.random() > 0.45) snare[15] = 1;
  else if (Math.random() > 0.6) snare[7] = 1;

  // Hi-hat groove with occasional open hats
  const denseHat = Math.random() > 0.5;
  for (let i = 0; i < 16; i++) {
    if (i % 2 === 0) {
      hat[i] = Math.random() > 0.14 ? 1 : 0;
    } else if (denseHat && Math.random() > 0.62) {
      hat[i] = 1;
    }
  }
  const openSlot = Math.random() > 0.5 ? 6 : 14;
  hat[openSlot] = 2;

  // 4-chord progression spread across the bar
  const chordSlots = Math.random() > 0.5 ? [0, 6, 8, 14] : [0, 4, 8, 12];
  const order = Math.random() > 0.4 ? [1, 2, 3, 4] : [1, 4, 2, 3];
  chordSlots.forEach((slot, idx) => {
    keys[slot] = order[idx];
  });

  return { kick, snare, hat, keys };
}
