import { useCallback, useEffect, useReducer, useState } from 'react';
import { audioEngine } from './audio/engine';
import { CassetteDeck } from './components/CassetteDeck';
import { KEYBOARD_KEY_TO_INDEX, MiniKeyboard } from './components/MiniKeyboard';
import { OledScreen } from './components/OledScreen';
import { RotaryKnob } from './components/RotaryKnob';
import { StepSequencer } from './components/StepSequencer';
import { TapeShelfModal } from './components/TapeShelfModal';
import { PRESET_TAPES } from './data/presets';
import { SCALES, SCALE_LIST } from './data/scales';
import { createInitialStudioState, studioReducer } from './state/studioReducer';
import type { PerformanceFxState } from './types/studio';

export default function App() {
  const [state, dispatch] = useReducer(studioReducer, undefined, createInitialStudioState);
  const [shelfOpen, setShelfOpen] = useState(false);
  const [activeNotes, setActiveNotes] = useState<Set<number>>(() => new Set());

  // Sync studio state into the Web Audio engine
  useEffect(() => {
    audioEngine.syncState(state.tape, state.perfFx);
  }, [state.tape, state.perfFx]);

  // Subscribe to sequencer step ticks
  useEffect(() => {
    return audioEngine.onStep((step) => {
      dispatch({ type: 'SET_STEP', step });
    });
  }, []);

  // Stop audio on unmount
  useEffect(() => {
    return () => audioEngine.stop();
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (state.isPlaying) {
      audioEngine.stop();
      dispatch({ type: 'SET_PLAYING', isPlaying: false });
    } else {
      audioEngine.syncState(state.tape, state.perfFx);
      audioEngine.start();
      dispatch({ type: 'SET_PLAYING', isPlaying: true });
    }
  }, [state.isPlaying, state.tape, state.perfFx]);

  const handleNotePress = useCallback((midi: number) => {
    audioEngine.playLiveNote(midi);
    setActiveNotes((prev) => {
      const next = new Set(prev);
      next.add(midi);
      return next;
    });
    window.setTimeout(() => {
      setActiveNotes((prev) => {
        const next = new Set(prev);
        next.delete(midi);
        return next;
      });
    }, 180);
  }, []);

  const handleCycleScale = useCallback(() => {
    const idx = SCALE_LIST.findIndex((s) => s.id === state.tape.scale);
    const nextScale = SCALE_LIST[(idx + 1) % SCALE_LIST.length];
    dispatch({ type: 'SET_SCALE', scale: nextScale.id });
  }, [state.tape.scale]);

  const handlePerfFxChange = useCallback(
    (key: keyof PerformanceFxState, active: boolean) => {
      if (active) audioEngine.ensureContext();
      dispatch({ type: 'SET_PERF_FX', key, active });
    },
    []
  );

  // Global keyboard shortcuts (Space = play/stop, A-K = live synth, Ctrl+Z = undo, Esc = close modal)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'Escape' && shelfOpen) {
        setShelfOpen(false);
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        dispatch({ type: 'UNDO' });
        return;
      }

      if (e.repeat) return;
      const lower = e.key.toLowerCase();
      if (lower in KEYBOARD_KEY_TO_INDEX) {
        const noteIdx = KEYBOARD_KEY_TO_INDEX[lower];
        const midi = SCALES[state.tape.scale].keyboardMidis[noteIdx];
        if (midi !== undefined) {
          handleNotePress(midi);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleNotePress, shelfOpen, state.tape.scale]);

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-3 sm:p-6">
      {/* Main Physical Hardware Chassis */}
      <main className="chassis relative w-full max-w-[920px] rounded-2xl border border-[#cfc9be] p-4 sm:p-6 flex flex-col gap-4">
        {/* Corner machined screws */}
        <span className="screw absolute top-3 left-3" aria-hidden="true" />
        <span className="screw absolute top-3 right-3" aria-hidden="true" />
        <span className="screw absolute bottom-3 left-3" aria-hidden="true" />
        <span className="screw absolute bottom-3 right-3" aria-hidden="true" />

        {/* Top Silkscreen Header + Preset Bank */}
        <header className="flex flex-wrap items-center justify-between gap-3 px-3 pt-1 pb-2.5 border-b border-[#d0cabf]">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#E24E2A]" />
              <h1 className="font-mono-tech text-sm sm:text-base font-semibold tracking-[0.14em] text-[#22211f]">
                PT-01
              </h1>
            </div>
            <span className="text-[#b5afa4]">/</span>
            <span className="silkscreen">POCKET TAPE STUDIO</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {PRESET_TAPES.map((preset, idx) => {
              const isSelected = state.activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    dispatch({
                      type: 'LOAD_TAPE',
                      tape: preset,
                      presetId: preset.id,
                    })
                  }
                  title={preset.name}
                  className={`hw-btn px-2 py-1 rounded text-[10px] font-mono-tech font-semibold cursor-pointer border ${
                    isSelected
                      ? 'bg-[#2b2a28] text-[#f3efe8] border-[#181716] hw-btn-pressed'
                      : 'bg-[#e6e1d8] text-[#45413b] border-[#c4beb3] hover:bg-[#ddd7cd]'
                  }`}
                >
                  0{idx + 1}
                </button>
              );
            })}

            <span className="w-px h-5 bg-[#cbc4b8] mx-1" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setShelfOpen(true)}
              className="hw-btn px-2.5 py-1 rounded bg-[#3D6B82] hover:bg-[#345d72] text-white border border-[#2c5061] font-mono-tech text-[10px] font-semibold tracking-wider cursor-pointer"
            >
              TAPE SHELF ({state.savedTapes.length})
            </button>
          </div>
        </header>

        {/* Upper Deck: Cassette Deck (Left) + OLED & Master Knobs (Right) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between">
            <CassetteDeck
              tapeName={state.tape.name}
              bpm={state.tape.bpm}
              isPlaying={state.isPlaying}
              perfFx={state.perfFx}
              canUndo={state.history.length > 0}
              onNameChange={(name) => dispatch({ type: 'SET_TAPE_NAME', name })}
              onTogglePlay={handleTogglePlay}
              onGenerate={() => dispatch({ type: 'GENERATE_PATTERN' })}
              onUndo={() => dispatch({ type: 'UNDO' })}
              onClear={() => dispatch({ type: 'CLEAR_PATTERN' })}
              onPerfFxChange={handlePerfFxChange}
            />
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between gap-3">
            <OledScreen
              bpm={state.tape.bpm}
              swing={state.tape.swing}
              scale={state.tape.scale}
              currentStep={state.currentStep}
              isPlaying={state.isPlaying}
              perfFx={state.perfFx}
              statusMessage={state.statusMessage}
              onCycleScale={handleCycleScale}
            />

            {/* Master Hardware Knob Strip */}
            <div className="recessed-panel rounded-lg px-2.5 py-3 sm:px-3 sm:py-2.5 border border-[#cbc5bb] flex flex-wrap justify-center sm:grid sm:grid-cols-7 gap-x-3 gap-y-3 sm:gap-2 items-center justify-items-center">
              <RotaryKnob
                label="TEMPO"
                value={state.tape.bpm}
                min={60}
                max={140}
                step={1}
                defaultValue={84}
                accentColor="#E24E2A"
                formatValue={(v) => `${Math.round(v)}`}
                onChange={(bpm) => dispatch({ type: 'SET_BPM', bpm })}
              />
              <RotaryKnob
                label="SWING"
                value={state.tape.swing}
                min={0}
                max={0.5}
                step={0.01}
                defaultValue={0.18}
                accentColor="#D49A2A"
                formatValue={(v) => `${Math.round(v * 200)}%`}
                onChange={(swing) => dispatch({ type: 'SET_SWING', swing })}
              />
              <RotaryKnob
                label="WARMTH"
                value={state.tape.fx.warmth}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.35}
                accentColor="#E24E2A"
                onChange={(value) => dispatch({ type: 'SET_FX', key: 'warmth', value })}
              />
              <RotaryKnob
                label="WOBBLE"
                value={state.tape.fx.wobble}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.3}
                accentColor="#3D6B82"
                onChange={(value) => dispatch({ type: 'SET_FX', key: 'wobble', value })}
              />
              <RotaryKnob
                label="DUST"
                value={state.tape.fx.dust}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.28}
                accentColor="#D49A2A"
                onChange={(value) => dispatch({ type: 'SET_FX', key: 'dust', value })}
              />
              <RotaryKnob
                label="RAIN"
                value={state.tape.fx.rain}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.15}
                accentColor="#3D6B82"
                onChange={(value) => dispatch({ type: 'SET_FX', key: 'rain', value })}
              />
              <RotaryKnob
                label="MASTER"
                value={state.tape.fx.volume}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.82}
                accentColor="#2b2a28"
                onChange={(value) => dispatch({ type: 'SET_FX', key: 'volume', value })}
              />
            </div>
          </div>
        </section>

        {/* Middle Deck: 4-Track 16-Step Sequencer */}
        <section>
          <StepSequencer
            pattern={state.tape.pattern}
            levels={state.tape.levels}
            mutes={state.tape.mutes}
            scale={state.tape.scale}
            currentStep={state.currentStep}
            onToggleStep={(track, step, cycleMode) =>
              dispatch({ type: 'TOGGLE_STEP', track, step, cycleMode })
            }
            onToggleMute={(track) => dispatch({ type: 'TOGGLE_TRACK_MUTE', track })}
            onLevelChange={(track, level) =>
              dispatch({ type: 'SET_TRACK_LEVEL', track, level })
            }
          />
        </section>

        {/* Lower Deck: Playable Live Synth Keyboard */}
        <section className="px-1">
          <MiniKeyboard
            scale={state.tape.scale}
            activeNotes={activeNotes}
            onNotePress={handleNotePress}
          />
        </section>

        {/* Subtle Hardware Footer Legend */}
        <footer className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#d0cabf] px-2 font-mono-tech text-[9px] text-[#7a746b]">
          <span>SPACE: PLAY/STOP · RIGHT-CLICK KEYS/HAT: CHORD / OPEN HAT · CTRL+Z: UNDO</span>
          <span>STEREO OUT // WEB AUDIO ENGINE</span>
        </footer>
      </main>

      <TapeShelfModal
        isOpen={shelfOpen}
        currentTape={state.tape}
        savedTapes={state.savedTapes}
        onClose={() => setShelfOpen(false)}
        onSaveCurrent={() => dispatch({ type: 'SAVE_CURRENT_TAPE' })}
        onLoadTape={(tape) =>
          dispatch({
            type: 'LOAD_TAPE',
            tape,
            presetId: null,
            message: `LOADED // ${tape.name}`,
          })
        }
        onDeleteTape={(id) => dispatch({ type: 'DELETE_SAVED_TAPE', id })}
      />
    </div>
  );
}
