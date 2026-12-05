import { SCALES } from './scales';
import type {
  PatternGrid,
  RecordedNote,
  ScaleId,
  SynthVoiceId,
  TapeSnapshot,
} from '../types/studio';

const createEmptyMelody = (): RecordedNote[][] =>
  Array.from({ length: 16 }, () => []);
const EMPTY_FX: null[] = Array(16).fill(null);

function makeArpMelody(
  scale: ScaleId,
  keysPattern: number[],
  steps: number[],
  voice: SynthVoiceId,
  octaveAdd = 12
): RecordedNote[][] {
  const melody = createEmptyMelody();
  const chords = SCALES[scale].chords;
  let activeChordIdx = 0;

  for (let s = 0; s < 16; s++) {
    if (keysPattern[s] > 0) {
      activeChordIdx = (keysPattern[s] - 1) % 4;
    }
    if (steps.includes(s)) {
      const chord = chords[activeChordIdx];
      const pick = chord[(s + activeChordIdx) % chord.length];
      melody[s] = [{ midi: pick + octaveAdd, voice }];
    }
  }
  return melody;
}

export const PRESET_TAPES: TapeSnapshot[] = [
  {
    id: 'preset-cold-peak',
    name: '01 / COLD PEAK',
    bpm: 92,
    swing: 0.08,
    scale: 'dreamy-tape',
    pattern: {
      kick:  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hat:   [1, 0, 0, 1, 0, 0, 2, 0, 1, 0, 0, 1, 0, 0, 2, 0],
      keys:  [1, 0, 0, 0, 2, 0, 0, 0, 3, 0, 0, 0, 4, 0, 0, 0],
    },
    melody: makeArpMelody(
      'dreamy-tape',
      [1, 0, 0, 0, 2, 0, 0, 0, 3, 0, 0, 0, 4, 0, 0, 0],
      [0, 3, 6, 8, 11, 14],
      'bell',
      12
    ),
    fxSteps: [...EMPTY_FX],
    synthVoice: 'bell',
    synthLevel: 0.78,
    subBass: true,
    levels: { kick: 0.72, snare: 0.54, hat: 0.48, keys: 0.92 },
    mutes: { kick: false, snare: false, hat: false, keys: false },
    fx: { warmth: 0.24, wobble: 0.26, dust: 0.14, rain: 0.08, volume: 0.84 },
  },
  {
    id: 'preset-rainy-ferry',
    name: '02 / RAINY FERRY',
    bpm: 76,
    swing: 0.22,
    scale: 'midnight-jazz',
    pattern: {
      kick:  [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      hat:   [1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 2, 0],
      keys:  [1, 0, 0, 0, 0, 0, 2, 0, 3, 0, 0, 0, 0, 0, 4, 0],
    },
    melody: createEmptyMelody(),
    fxSteps: [...EMPTY_FX],
    synthVoice: 'rhodes',
    synthLevel: 0.85,
    subBass: true,
    levels: { kick: 0.86, snare: 0.75, hat: 0.55, keys: 0.9 },
    mutes: { kick: false, snare: false, hat: false, keys: false },
    fx: { warmth: 0.48, wobble: 0.42, dust: 0.26, rain: 0.44, volume: 0.82 },
  },
  {
    id: 'preset-night-drive',
    name: '03 / NIGHT DRIVE',
    bpm: 112,
    swing: 0.04,
    scale: 'city-pop',
    pattern: {
      kick:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hat:   [1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 1],
      keys:  [1, 0, 0, 0, 0, 0, 2, 0, 3, 0, 0, 0, 4, 0, 0, 0],
    },
    melody: makeArpMelody(
      'city-pop',
      [1, 0, 0, 0, 0, 0, 2, 0, 3, 0, 0, 0, 4, 0, 0, 0],
      [0, 2, 4, 7, 8, 10, 12, 15],
      'pluck',
      12
    ),
    fxSteps: [...EMPTY_FX],
    synthVoice: 'lead',
    synthLevel: 0.82,
    subBass: true,
    levels: { kick: 0.94, snare: 0.86, hat: 0.66, keys: 0.84 },
    mutes: { kick: false, snare: false, hat: false, keys: false },
    fx: { warmth: 0.18, wobble: 0.18, dust: 0.08, rain: 0.0, volume: 0.84 },
  },
  {
    id: 'preset-pulse-124',
    name: '04 / PULSE 124',
    bpm: 124,
    swing: 0.14,
    scale: 'warm-soul',
    pattern: {
      kick:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hat:   [0, 0, 2, 0, 0, 0, 2, 1, 0, 0, 2, 0, 0, 1, 2, 0],
      keys:  [1, 0, 0, 2, 0, 0, 2, 0, 3, 0, 0, 4, 0, 0, 4, 0],
    },
    melody: makeArpMelody(
      'warm-soul',
      [1, 0, 0, 2, 0, 0, 2, 0, 3, 0, 0, 4, 0, 0, 4, 0],
      [2, 6, 10, 14],
      'organ',
      12
    ),
    fxSteps: [...EMPTY_FX],
    synthVoice: 'organ',
    synthLevel: 0.82,
    subBass: true,
    levels: { kick: 0.96, snare: 0.84, hat: 0.72, keys: 0.82 },
    mutes: { kick: false, snare: false, hat: false, keys: false },
    fx: { warmth: 0.16, wobble: 0.12, dust: 0.05, rain: 0.0, volume: 0.84 },
  },
  {
    id: 'preset-blank',
    name: '05 / BLANK TAPE',
    bpm: 88,
    swing: 0.12,
    scale: 'lofi-minor',
    pattern: {
      kick:  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      hat:   [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      keys:  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
    melody: createEmptyMelody(),
    fxSteps: [...EMPTY_FX],
    synthVoice: 'rhodes',
    synthLevel: 0.85,
    subBass: true,
    levels: { kick: 0.9, snare: 0.82, hat: 0.65, keys: 0.85 },
    mutes: { kick: false, snare: false, hat: false, keys: false },
    fx: { warmth: 0.28, wobble: 0.22, dust: 0.18, rain: 0.0, volume: 0.82 },
  },
];

export interface GeneratedGroove {
  genreLabel: string;
  bpm: number;
  swing: number;
  scale: ScaleId;
  synthVoice: SynthVoiceId;
  pattern: PatternGrid;
  melody: RecordedNote[][];
}

let lastGenreIdx = -1;

export function generateMusicalGroove(): GeneratedGroove {
  const genres = ['COLD AMBIENT', 'LO-FI CHILL', 'SYNTHWAVE', 'HOUSE GROOVE', 'DARK TRAP'] as const;
  let genreIdx = Math.floor(Math.random() * genres.length);
  if (genreIdx === lastGenreIdx) {
    genreIdx = (genreIdx + 1) % genres.length;
  }
  lastGenreIdx = genreIdx;
  const genre = genres[genreIdx];

  const kick = Array(16).fill(0);
  const snare = Array(16).fill(0);
  const hat = Array(16).fill(0);
  const keys = Array(16).fill(0);

  let bpm = 90;
  let swing = 0.12;
  let scale: ScaleId = 'dreamy-tape';
  let synthVoice: SynthVoiceId = 'bell';
  let arpSteps: number[] = [];

  if (genre === 'COLD AMBIENT') {
    bpm = 86 + Math.floor(Math.random() * 16); // 86..101
    swing = 0.05;
    scale = Math.random() > 0.5 ? 'dreamy-tape' : 'bossa-nova';
    synthVoice = Math.random() > 0.45 ? 'bell' : 'pluck';
    kick[0] = 1;
    if (Math.random() > 0.35) kick[6] = 1;
    kick[10] = 1;
    snare[8] = 1;
    [0, 3, 6, 8, 11, 14].forEach((s) => {
      hat[s] = s % 6 === 0 ? 2 : 1;
    });
    keys[0] = 1;
    keys[4] = 2;
    keys[8] = 3;
    keys[12] = 4;
    arpSteps = [0, 3, 5, 6, 8, 11, 13, 14].filter(() => Math.random() > 0.22);
  } else if (genre === 'LO-FI CHILL') {
    bpm = 72 + Math.floor(Math.random() * 16); // 72..87
    swing = 0.24;
    scale = Math.random() > 0.5 ? 'lofi-minor' : 'midnight-jazz';
    synthVoice = 'rhodes';
    kick[0] = 1;
    if (Math.random() > 0.35) kick[7] = 1;
    kick[10] = 1;
    if (Math.random() > 0.6) kick[3] = 1;
    snare[4] = 1;
    snare[12] = 1;
    if (Math.random() > 0.45) snare[15] = 1;
    for (let i = 0; i < 16; i += 2) hat[i] = 1;
    hat[Math.random() > 0.5 ? 6 : 14] = 2;
    keys[0] = 1;
    keys[6] = 2;
    keys[8] = 3;
    keys[14] = 4;
    arpSteps = [2, 6, 10, 14].filter(() => Math.random() > 0.25);
  } else if (genre === 'SYNTHWAVE') {
    bpm = 106 + Math.floor(Math.random() * 14); // 106..119
    swing = 0.02;
    scale = Math.random() > 0.5 ? 'city-pop' : 'neo-soul';
    synthVoice = Math.random() > 0.5 ? 'pluck' : 'lead';
    [0, 4, 8, 12].forEach((s) => (kick[s] = 1));
    if (Math.random() > 0.4) kick[14] = 1;
    snare[4] = 1;
    snare[12] = 1;
    for (let i = 0; i < 16; i++) hat[i] = i % 4 === 2 ? 2 : i % 2 === 0 ? 1 : 0;
    keys[0] = 1;
    keys[4] = 2;
    keys[8] = 3;
    keys[12] = 4;
    arpSteps = [0, 2, 4, 6, 8, 10, 12, 14].filter(() => Math.random() > 0.18);
  } else if (genre === 'HOUSE GROOVE') {
    bpm = 120 + Math.floor(Math.random() * 10); // 120..129
    swing = 0.14;
    scale = Math.random() > 0.5 ? 'warm-soul' : 'bossa-nova';
    synthVoice = Math.random() > 0.5 ? 'organ' : 'rhodes';
    [0, 4, 8, 12].forEach((s) => (kick[s] = 1));
    snare[4] = 1;
    snare[12] = 1;
    [2, 6, 10, 14].forEach((s) => (hat[s] = 2));
    [7, 13].forEach((s) => {
      if (Math.random() > 0.4) hat[s] = 1;
    });
    keys[0] = 1;
    keys[3] = 2;
    keys[8] = 3;
    keys[11] = 4;
    arpSteps = [2, 6, 10, 14];
  } else {
    // DARK TRAP
    bpm = 128 + Math.floor(Math.random() * 12); // 128..139
    swing = 0.06;
    scale = 'dark-phonk';
    synthVoice = Math.random() > 0.5 ? '8bit' : 'bell';
    kick[0] = 1;
    kick[6] = 1;
    kick[10] = 1;
    if (Math.random() > 0.5) kick[14] = 1;
    snare[8] = 1;
    for (let i = 0; i < 16; i++) {
      hat[i] = i === 14 ? 2 : i % 2 === 0 || i >= 12 ? 1 : 0;
    }
    keys[0] = 1;
    keys[8] = 3;
    keys[12] = 4;
    arpSteps = [0, 3, 6, 9, 12, 15].filter(() => Math.random() > 0.25);
  }

  const pattern: PatternGrid = { kick, snare, hat, keys };
  const melody = makeArpMelody(scale, keys, arpSteps, synthVoice, 12);

  return {
    genreLabel: genre,
    bpm,
    swing,
    scale,
    synthVoice,
    pattern,
    melody,
  };
}
