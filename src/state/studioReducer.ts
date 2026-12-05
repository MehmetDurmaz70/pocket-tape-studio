import { PRESET_TAPES, generateMusicalGroove } from '../data/presets';
import { SCALES } from '../data/scales';
import type {
  MasterFxParams,
  PatternGrid,
  PerfFxKey,
  PerformanceFxState,
  RecordedNote,
  ScaleId,
  StudioState,
  SynthVoiceId,
  TapeSnapshot,
  TrackId,
} from '../types/studio';

const STORAGE_KEY = 'pt01_saved_tapes_v1';

export function loadSavedTapes(): TapeSnapshot[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function persistSavedTapes(tapes: TapeSnapshot[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tapes));
  } catch {
    // ignore storage quota errors
  }
}

function normalizeMelody(raw: unknown, fallbackVoice: SynthVoiceId): RecordedNote[][] {
  if (!Array.isArray(raw) || raw.length !== 16) {
    return Array.from({ length: 16 }, () => []);
  }
  return raw.map((cell) => {
    if (Array.isArray(cell)) {
      return cell
        .filter((n): n is RecordedNote => n && typeof n.midi === 'number' && typeof n.voice === 'string')
        .map((n) => ({ midi: n.midi, voice: n.voice }));
    }
    // Backward compatibility with old single-MIDI format
    if (typeof cell === 'number') {
      return [{ midi: cell, voice: fallbackVoice }];
    }
    return [];
  });
}

export function encodeTapeCode(tape: TapeSnapshot): string {
  const payload = {
    n: tape.name,
    b: tape.bpm,
    s: tape.swing,
    k: tape.scale,
    p: tape.pattern,
    m: tape.melody,
    fx: tape.fxSteps,
    v: tape.synthVoice,
    sl: tape.synthLevel,
    sb: tape.subBass,
    l: tape.levels,
    f: tape.fx,
  };
  return 'PT01:' + btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
}

export function decodeTapeCode(code: string): TapeSnapshot | null {
  try {
    const trimmed = code.trim();
    const raw = trimmed.startsWith('PT01:') ? trimmed.slice(5) : trimmed;
    const json = decodeURIComponent(escape(atob(raw)));
    const p = JSON.parse(json);
    if (!p || !p.p || !Array.isArray(p.p.kick)) return null;

    const voice: SynthVoiceId = p.v || 'rhodes';
    return {
      id: `import-${Date.now()}`,
      name: typeof p.n === 'string' ? p.n.slice(0, 22) : 'IMPORTED TAPE',
      bpm: typeof p.b === 'number' ? Math.max(60, Math.min(140, p.b)) : 84,
      swing: typeof p.s === 'number' ? Math.max(0, Math.min(0.5, p.s)) : 0.18,
      scale: p.k || 'lofi-minor',
      pattern: p.p,
      melody: normalizeMelody(p.m, voice),
      fxSteps: Array.isArray(p.fx) && p.fx.length === 16 ? p.fx : Array(16).fill(null),
      synthVoice: voice,
      synthLevel: typeof p.sl === 'number' ? Math.max(0, Math.min(1, p.sl)) : 0.85,
      subBass: typeof p.sb === 'boolean' ? p.sb : true,
      levels: p.l || { kick: 0.9, snare: 0.82, hat: 0.65, keys: 0.85 },
      mutes: { kick: false, snare: false, hat: false, keys: false },
      fx: p.f || { warmth: 0.32, wobble: 0.28, dust: 0.25, rain: 0.1, volume: 0.82 },
    };
  } catch {
    return null;
  }
}

function clonePattern(pattern: PatternGrid): PatternGrid {
  return {
    kick: [...pattern.kick],
    snare: [...pattern.snare],
    hat: [...pattern.hat],
    keys: [...pattern.keys],
  };
}

function cloneTape(tape: TapeSnapshot): TapeSnapshot {
  const voice: SynthVoiceId = tape.synthVoice || 'rhodes';
  return {
    ...tape,
    pattern: clonePattern(tape.pattern),
    melody: normalizeMelody(tape.melody, voice),
    fxSteps: Array.isArray(tape.fxSteps) && tape.fxSteps.length === 16
      ? [...tape.fxSteps]
      : Array(16).fill(null),
    synthVoice: voice,
    synthLevel: typeof tape.synthLevel === 'number' ? tape.synthLevel : 0.85,
    subBass: typeof tape.subBass === 'boolean' ? tape.subBass : true,
    levels: { ...tape.levels },
    mutes: { ...tape.mutes },
    fx: { ...tape.fx },
  };
}

export function createInitialStudioState(): StudioState {
  const starter = cloneTape(PRESET_TAPES[0]);
  return {
    tape: starter,
    isPlaying: false,
    isRecording: false,
    octaveShift: 0,
    currentStep: -1,
    activePresetId: starter.id,
    savedTapes: loadSavedTapes(),
    perfFx: {
      tapeStop: false,
      radio: false,
      stutter: false,
    },
    statusMessage: 'READY // PRESS PLAY',
    history: [],
  };
}

export type StudioAction =
  | { type: 'SET_PLAYING'; isPlaying: boolean }
  | { type: 'SET_STEP'; step: number }
  | { type: 'TOGGLE_STEP'; track: TrackId; step: number; cycleMode?: boolean }
  | { type: 'SET_BPM'; bpm: number }
  | { type: 'SET_SWING'; swing: number }
  | { type: 'SET_SCALE'; scale: ScaleId }
  | { type: 'SET_TAPE_NAME'; name: string }
  | { type: 'SET_TRACK_LEVEL'; track: TrackId; level: number }
  | { type: 'TOGGLE_TRACK_MUTE'; track: TrackId }
  | { type: 'SET_FX'; key: keyof MasterFxParams; value: number }
  | { type: 'SET_PERF_FX'; key: keyof PerformanceFxState; active: boolean }
  | { type: 'LOAD_TAPE'; tape: TapeSnapshot; presetId: string | null; message?: string }
  | { type: 'GENERATE_PATTERN' }
  | { type: 'CLEAR_PATTERN' }
  | { type: 'UNDO' }
  | { type: 'SAVE_CURRENT_TAPE' }
  | { type: 'DELETE_SAVED_TAPE'; id: string }
  | { type: 'SET_STATUS'; message: string }
  | { type: 'TOGGLE_RECORDING' }
  | { type: 'RECORD_MELODY_NOTE'; midi: number }
  | { type: 'CLEAR_MELODY' }
  | { type: 'SET_SYNTH_VOICE'; voice: SynthVoiceId }
  | { type: 'SET_SYNTH_LEVEL'; level: number }
  | { type: 'TOGGLE_SUB_BASS' }
  | { type: 'SHIFT_OCTAVE'; delta: number };

export function studioReducer(state: StudioState, action: StudioAction): StudioState {
  switch (action.type) {
    case 'SET_PLAYING':
      return {
        ...state,
        isPlaying: action.isPlaying,
        currentStep: action.isPlaying ? state.currentStep : -1,
        statusMessage: action.isPlaying ? `PLAYING // ${state.tape.name}` : 'STOPPED',
      };

    case 'SET_STEP': {
      let nextTape = state.tape;
      if (state.isRecording && state.isPlaying && action.step >= 0) {
        const activeFx: PerfFxKey | null = state.perfFx.tapeStop
          ? 'tapeStop'
          : state.perfFx.stutter
          ? 'stutter'
          : state.perfFx.radio
          ? 'radio'
          : null;
        if (activeFx) {
          const nextFxSteps = [...state.tape.fxSteps];
          nextFxSteps[action.step] = activeFx;
          nextTape = { ...state.tape, fxSteps: nextFxSteps };
        }
      }
      return {
        ...state,
        tape: nextTape,
        currentStep: action.step,
      };
    }

    case 'TOGGLE_STEP': {
      const { track, step, cycleMode } = action;
      const prevPattern = clonePattern(state.tape.pattern);
      const nextPattern = clonePattern(state.tape.pattern);
      const currentVal = nextPattern[track][step];

      if (track === 'keys') {
        if (cycleMode) {
          nextPattern.keys[step] = (currentVal + 1) % 5;
        } else if (currentVal === 0) {
          // Pick chord degree based on bar quarter so clicking immediately builds a progression
          nextPattern.keys[step] = Math.floor(step / 4) + 1;
        } else {
          nextPattern.keys[step] = 0;
        }
      } else if (track === 'hat') {
        // 3-state tap: empty -> closed (•) -> open (○) -> empty
        nextPattern.hat[step] = (currentVal + 1) % 3;
      } else {
        nextPattern[track][step] = currentVal > 0 ? 0 : 1;
      }

      const history = [...state.history.slice(-19), prevPattern];
      return {
        ...state,
        tape: { ...state.tape, pattern: nextPattern },
        history,
      };
    }

    case 'SET_BPM':
      return {
        ...state,
        tape: { ...state.tape, bpm: Math.max(60, Math.min(140, Math.round(action.bpm))) },
        statusMessage: `TEMPO ${Math.round(action.bpm)} BPM`,
      };

    case 'SET_SWING':
      return {
        ...state,
        tape: { ...state.tape, swing: Math.max(0, Math.min(0.5, action.swing)) },
        statusMessage: `SWING ${Math.round(action.swing * 200)}%`,
      };

    case 'SET_SCALE': {
      const oldRoot = SCALES[state.tape.scale].rootMidi;
      const newRoot = SCALES[action.scale].rootMidi;
      let delta = newRoot - oldRoot;
      if (delta > 6) delta -= 12;
      if (delta < -6) delta += 12;

      const transposedMelody = state.tape.melody.map((cell) =>
        cell.map((n) => ({ ...n, midi: n.midi + delta }))
      );

      return {
        ...state,
        tape: {
          ...state.tape,
          scale: action.scale,
          melody: transposedMelody,
        },
        statusMessage: `KEY // ${SCALES[action.scale].shortName} (${SCALES[action.scale].name.toUpperCase()})`,
      };
    }

    case 'SET_TAPE_NAME':
      return {
        ...state,
        tape: { ...state.tape, name: action.name.slice(0, 22) },
      };

    case 'SET_TRACK_LEVEL':
      return {
        ...state,
        tape: {
          ...state.tape,
          levels: { ...state.tape.levels, [action.track]: action.level },
        },
        statusMessage: `${action.track.toUpperCase()} LVL ${Math.round(action.level * 100)}%`,
      };

    case 'TOGGLE_TRACK_MUTE': {
      const nextMute = !state.tape.mutes[action.track];
      return {
        ...state,
        tape: {
          ...state.tape,
          mutes: { ...state.tape.mutes, [action.track]: nextMute },
        },
        statusMessage: `${action.track.toUpperCase()} ${nextMute ? 'MUTED' : 'ACTIVE'}`,
      };
    }

    case 'SET_FX':
      return {
        ...state,
        tape: {
          ...state.tape,
          fx: { ...state.tape.fx, [action.key]: Math.max(0, Math.min(1, action.value)) },
        },
        statusMessage: `${action.key.toUpperCase()} ${Math.round(action.value * 100)}%`,
      };

    case 'SET_PERF_FX': {
      let nextTape = state.tape;
      if (action.active && state.isRecording && state.isPlaying && state.currentStep >= 0) {
        const nextFxSteps = [...state.tape.fxSteps];
        nextFxSteps[state.currentStep] = action.key;
        nextTape = { ...state.tape, fxSteps: nextFxSteps };
      }
      return {
        ...state,
        tape: nextTape,
        perfFx: { ...state.perfFx, [action.key]: action.active },
        statusMessage: action.active
          ? `${state.isRecording ? 'REC FX' : 'FX'} // ${action.key.toUpperCase()}`
          : `PLAYING // ${state.tape.name}`,
      };
    }

    case 'LOAD_TAPE':
      return {
        ...state,
        tape: cloneTape(action.tape),
        activePresetId: action.presetId,
        history: [...state.history.slice(-19), clonePattern(state.tape.pattern)],
        statusMessage: action.message || `LOADED // ${action.tape.name}`,
      };

    case 'GENERATE_PATTERN': {
      const groove = generateMusicalGroove();
      return {
        ...state,
        tape: {
          ...state.tape,
          bpm: groove.bpm,
          swing: groove.swing,
          scale: groove.scale,
          synthVoice: groove.synthVoice,
          pattern: groove.pattern,
          melody: groove.melody,
          fxSteps: Array(16).fill(null),
        },
        history: [...state.history.slice(-19), clonePattern(state.tape.pattern)],
        statusMessage: `GEN // ${groove.genreLabel} (${groove.bpm} BPM)`,
      };
    }

    case 'CLEAR_PATTERN':
      return {
        ...state,
        tape: {
          ...state.tape,
          pattern: {
            kick: Array(16).fill(0),
            snare: Array(16).fill(0),
            hat: Array(16).fill(0),
            keys: Array(16).fill(0),
          },
        },
        history: [...state.history.slice(-19), clonePattern(state.tape.pattern)],
        statusMessage: 'PATTERN CLEARED',
      };

    case 'UNDO': {
      if (state.history.length === 0) return state;
      const previous = state.history[state.history.length - 1];
      return {
        ...state,
        tape: { ...state.tape, pattern: previous },
        history: state.history.slice(0, -1),
        statusMessage: 'UNDO PATTERN',
      };
    }

    case 'SAVE_CURRENT_TAPE': {
      const savedCopy: TapeSnapshot = {
        ...cloneTape(state.tape),
        id: `user-${Date.now()}`,
        name: state.tape.name.trim() || 'UNTITLED TAPE',
        updatedAt: Date.now(),
      };
      const existingIdx = state.savedTapes.findIndex(
        (t) => t.name.toLowerCase() === savedCopy.name.toLowerCase()
      );
      const nextSaved =
        existingIdx >= 0
          ? state.savedTapes.map((t, i) => (i === existingIdx ? savedCopy : t))
          : [savedCopy, ...state.savedTapes];
      persistSavedTapes(nextSaved);
      return {
        ...state,
        savedTapes: nextSaved,
        statusMessage: `SAVED TO SHELF // ${savedCopy.name}`,
      };
    }

    case 'DELETE_SAVED_TAPE': {
      const nextSaved = state.savedTapes.filter((t) => t.id !== action.id);
      persistSavedTapes(nextSaved);
      return {
        ...state,
        savedTapes: nextSaved,
        statusMessage: 'REMOVED FROM SHELF',
      };
    }

    case 'SET_STATUS':
      return {
        ...state,
        statusMessage: action.message,
      };

    case 'TOGGLE_RECORDING': {
      const nextRec = !state.isRecording;
      return {
        ...state,
        isRecording: nextRec,
        statusMessage: nextRec ? 'REC ARMED // PLAY SYNTH' : 'REC OFF',
      };
    }

    case 'RECORD_MELODY_NOTE': {
      if (!state.isRecording || !state.isPlaying || state.currentStep < 0) return state;
      const voice = state.tape.synthVoice;
      const nextMelody = state.tape.melody.map((cell, idx) => {
        if (idx !== state.currentStep) return cell;
        // Overdub by voice: keep other recorded voices on this step, replace same voice
        const otherVoices = cell.filter((n) => n.voice !== voice);
        return [...otherVoices, { midi: action.midi, voice }];
      });
      return {
        ...state,
        tape: { ...state.tape, melody: nextMelody },
      };
    }

    case 'CLEAR_MELODY':
      return {
        ...state,
        tape: {
          ...state.tape,
          melody: Array.from({ length: 16 }, () => []),
          fxSteps: Array(16).fill(null),
        },
        statusMessage: 'CLEARED REC (MELODY + FX)',
      };

    case 'SET_SYNTH_VOICE':
      return {
        ...state,
        tape: { ...state.tape, synthVoice: action.voice },
        statusMessage: `SYNTH // ${action.voice.toUpperCase()}`,
      };

    case 'SET_SYNTH_LEVEL':
      return {
        ...state,
        tape: { ...state.tape, synthLevel: Math.max(0, Math.min(1, action.level)) },
        statusMessage: `SYNTH LVL ${Math.round(action.level * 100)}%`,
      };

    case 'TOGGLE_SUB_BASS': {
      const nextBass = !state.tape.subBass;
      return {
        ...state,
        tape: { ...state.tape, subBass: nextBass },
        statusMessage: `SUB BASS ${nextBass ? 'ON' : 'OFF'}`,
      };
    }

    case 'SHIFT_OCTAVE': {
      const nextOct = Math.max(-2, Math.min(2, state.octaveShift + action.delta));
      return {
        ...state,
        octaveShift: nextOct,
        statusMessage: `OCTAVE ${nextOct >= 0 ? `+${nextOct}` : nextOct}`,
      };
    }

    default:
      return state;
  }
}
