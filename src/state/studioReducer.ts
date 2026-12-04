import { PRESET_TAPES, generateMusicalPattern } from '../data/presets';
import type {
  MasterFxParams,
  PatternGrid,
  PerformanceFxState,
  ScaleId,
  StudioState,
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

export function encodeTapeCode(tape: TapeSnapshot): string {
  const payload = {
    n: tape.name,
    b: tape.bpm,
    s: tape.swing,
    k: tape.scale,
    p: tape.pattern,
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

    return {
      id: `import-${Date.now()}`,
      name: typeof p.n === 'string' ? p.n.slice(0, 22) : 'IMPORTED TAPE',
      bpm: typeof p.b === 'number' ? Math.max(60, Math.min(140, p.b)) : 84,
      swing: typeof p.s === 'number' ? Math.max(0, Math.min(0.5, p.s)) : 0.18,
      scale: p.k || 'lofi-minor',
      pattern: p.p,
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
  return {
    ...tape,
    pattern: clonePattern(tape.pattern),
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
    currentStep: -1,
    activePresetId: starter.id,
    savedTapes: loadSavedTapes(),
    perfFx: {
      tapeStop: false,
      radio: false,
      stutter: false,
    },
    statusMessage: 'READY // PRESS SPACE OR PLAY',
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
  | { type: 'SET_STATUS'; message: string };

export function studioReducer(state: StudioState, action: StudioAction): StudioState {
  switch (action.type) {
    case 'SET_PLAYING':
      return {
        ...state,
        isPlaying: action.isPlaying,
        currentStep: action.isPlaying ? state.currentStep : -1,
        statusMessage: action.isPlaying ? `PLAYING // ${state.tape.name}` : 'STOPPED',
      };

    case 'SET_STEP':
      return {
        ...state,
        currentStep: action.step,
      };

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
      } else if (track === 'hat' && cycleMode) {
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

    case 'SET_SCALE':
      return {
        ...state,
        tape: { ...state.tape, scale: action.scale },
        statusMessage: `SCALE // ${action.scale.toUpperCase()}`,
      };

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

    case 'SET_PERF_FX':
      return {
        ...state,
        perfFx: { ...state.perfFx, [action.key]: action.active },
        statusMessage: action.active
          ? `FX ENGAGED // ${action.key.toUpperCase()}`
          : `PLAYING // ${state.tape.name}`,
      };

    case 'LOAD_TAPE':
      return {
        ...state,
        tape: cloneTape(action.tape),
        activePresetId: action.presetId,
        history: [...state.history.slice(-19), clonePattern(state.tape.pattern)],
        statusMessage: action.message || `LOADED // ${action.tape.name}`,
      };

    case 'GENERATE_PATTERN':
      return {
        ...state,
        tape: {
          ...state.tape,
          pattern: generateMusicalPattern(),
        },
        history: [...state.history.slice(-19), clonePattern(state.tape.pattern)],
        statusMessage: 'GENERATED NEW GROOVE',
      };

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

    default:
      return state;
  }
}
