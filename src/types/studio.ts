export type TrackId = 'kick' | 'snare' | 'hat' | 'keys';

export type ScaleId =
  | 'lofi-minor'
  | 'neo-soul'
  | 'midnight-jazz'
  | 'city-pop'
  | 'dark-phonk'
  | 'bossa-nova'
  | 'dreamy-tape'
  | 'warm-soul';

export type SynthVoiceId =
  | 'rhodes'
  | 'bell'
  | 'lead'
  | 'organ'
  | 'pluck'
  | '8bit';

export type PerfFxKey = 'tapeStop' | 'radio' | 'stutter';

export interface ScaleDefinition {
  id: ScaleId;
  name: string;
  shortName: string;
  rootMidi: number;
  chords: number[][];
  chordNames: [string, string, string, string];
  keyboardMidis: number[];
}

export type PatternGrid = Record<TrackId, number[]>;

export type TrackLevels = Record<TrackId, number>;

export type TrackMutes = Record<TrackId, boolean>;

export interface MasterFxParams {
  warmth: number; // 0..1 (higher = warmer / lower LPF cutoff)
  wobble: number; // 0..1 (tape wow & flutter depth)
  dust: number;   // 0..1 (vinyl crackle level)
  rain: number;   // 0..1 (rain ambience level)
  volume: number; // 0..1 (master output)
}

export interface RecordedNote {
  midi: number;
  voice: SynthVoiceId;
}

export interface TapeSnapshot {
  id: string;
  name: string;
  bpm: number;
  swing: number; // 0..0.5
  scale: ScaleId;
  pattern: PatternGrid;
  melody: RecordedNote[][];        // 16-step multi-voice layered synth recording
  fxSteps: (PerfFxKey | null)[];   // 16-step live-recorded performance FX automation
  synthVoice: SynthVoiceId;
  synthLevel: number;              // 0..1 dedicated piano/synth volume
  subBass: boolean;
  levels: TrackLevels;
  mutes: TrackMutes;
  fx: MasterFxParams;
  updatedAt?: number;
}

export interface PerformanceFxState {
  tapeStop: boolean;
  radio: boolean;
  stutter: boolean;
}

export interface StudioState {
  tape: TapeSnapshot;
  isPlaying: boolean;
  isRecording: boolean;
  octaveShift: number; // -2..+2
  currentStep: number;
  activePresetId: string | null;
  savedTapes: TapeSnapshot[];
  perfFx: PerformanceFxState;
  statusMessage: string;
  history: PatternGrid[];
}
