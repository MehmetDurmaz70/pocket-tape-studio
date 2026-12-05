import { useCallback, useEffect, useReducer, useState } from 'react';
import { audioEngine } from './audio/engine';
import { CassetteDeck } from './components/CassetteDeck';
import { KEYBOARD_CODE_TO_INDEX, MiniKeyboard } from './components/MiniKeyboard';
import { MonitorDeck } from './components/MonitorDeck';
import { OledScreen } from './components/OledScreen';
import { RotaryKnob } from './components/RotaryKnob';
import { StepSequencer } from './components/StepSequencer';
import { TapeShelfModal } from './components/TapeShelfModal';
import { PRESET_TAPES } from './data/presets';
import { SCALES, SCALE_LIST } from './data/scales';
import { createInitialStudioState, studioReducer } from './state/studioReducer';
import type { PerformanceFxState, SynthVoiceId } from './types/studio';

const SYNTH_VOICES: SynthVoiceId[] = ['rhodes', 'bell', 'lead', 'organ', 'pluck', '8bit'];

export default function App() {
  const [state, dispatch] = useReducer(studioReducer, undefined, createInitialStudioState);
  const [shelfOpen, setShelfOpen] = useState(false);
  const [syncWithGame, setSyncWithGame] = useState(false);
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

  const handleToggleSync = useCallback(() => {
    setSyncWithGame((prev) => {
      const next = !prev;
      dispatch({
        type: 'SET_STATUS',
        message: next ? 'TEMPO SYNCED TO GAME SPEED' : 'TEMPO SYNC OFF',
      });
      return next;
    });
  }, []);

  // Whenever user clicks any PT-01 button/pad, smoothly return keyboard focus to the game iframe
  // so WASD + Space keep working without extra clicks!
  const handleChassisClickCapture = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (shelfOpen) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const tag = target.tagName;
      if (tag === 'TEXTAREA') return;
      if (tag === 'INPUT' && (target as HTMLInputElement).type !== 'range') return;

      window.setTimeout(() => {
        const active = document.activeElement as HTMLElement | null;
        if (active && active.tagName === 'BUTTON') active.blur();
        const iframe = document.querySelector<HTMLIFrameElement>(
          'iframe[data-game-iframe]'
        );
        if (iframe) {
          iframe.focus();
          iframe.contentWindow?.focus();
          iframe.contentWindow?.postMessage({ type: 'PT01_FOCUS_GAME' }, '*');
        }
      }, 45);
    },
    [shelfOpen]
  );

  // Stop audio on unmount
  useEffect(() => {
    return () => audioEngine.stop();
  }, []);

  // Live Game-Speed -> TEMPO BPM sync (Cold Smoke km/h & Block Parkour speed)
  useEffect(() => {
    if (!syncWithGame) return;
    const onMessage = (e: MessageEvent) => {
      if (!e.data || e.data.type !== 'PT01_GAME_SPEED') return;
      const kmh = Number(e.data.speedKmh) || 0;
      // Musical sweet spot: 0 km/h -> 70 BPM, ~45 km/h -> 98 BPM, ~80 km/h -> 115 BPM, 135+ km/h -> 140 BPM
      const norm = Math.min(1, Math.max(0, kmh / 135));
      const mappedBpm = Math.round(70 + Math.pow(norm, 0.82) * 70);
      dispatch({ type: 'SET_BPM', bpm: mappedBpm });
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [syncWithGame]);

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

  const handleNotePress = useCallback(
    (midi: number) => {
      audioEngine.playLiveNote(midi, state.tape.synthVoice);
      if (state.isRecording && state.isPlaying) {
        dispatch({ type: 'RECORD_MELODY_NOTE', midi });
      }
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
    },
    [state.isPlaying, state.isRecording, state.tape.synthVoice]
  );

  const handleCycleScale = useCallback(() => {
    const idx = SCALE_LIST.findIndex((s) => s.id === state.tape.scale);
    const nextScale = SCALE_LIST[(idx + 1) % SCALE_LIST.length];
    dispatch({ type: 'SET_SCALE', scale: nextScale.id });
  }, [state.tape.scale]);

  const handleCycleVoice = useCallback(() => {
    const idx = SYNTH_VOICES.indexOf(state.tape.synthVoice);
    const nextVoice = SYNTH_VOICES[(idx + 1) % SYNTH_VOICES.length];
    dispatch({ type: 'SET_SYNTH_VOICE', voice: nextVoice });
  }, [state.tape.synthVoice]);

  const handlePerfFxChange = useCallback(
    (key: keyof PerformanceFxState, active: boolean) => {
      if (active) audioEngine.ensureContext();
      dispatch({ type: 'SET_PERF_FX', key, active });
    },
    []
  );

  // Forwarded live piano keys (F-G-H..) from focused game iframe (e.g. Cold Smoke)
  useEffect(() => {
    const onPianoMessage = (e: MessageEvent) => {
      if (!e.data || e.data.type !== 'PT01_PIANO_KEY') return;
      const code = String(e.data.code || '');
      if (code in KEYBOARD_CODE_TO_INDEX) {
        const noteIdx = KEYBOARD_CODE_TO_INDEX[code];
        const baseMidi = SCALES[state.tape.scale].keyboardMidis[noteIdx];
        if (baseMidi !== undefined) {
          handleNotePress(baseMidi + state.octaveShift * 12);
        }
      }
    };
    window.addEventListener('message', onPianoMessage);
    return () => window.removeEventListener('message', onPianoMessage);
  }, [handleNotePress, state.octaveShift, state.tape.scale]);

  // Global keyboard shortcuts:
  // - Piano starts on F-G-H (KeyF..Quote) so W-A-S-D and Space never conflict with games!
  // - Space toggles Play/Stop ONLY in loop mode (in game mode, Space jumps!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'TEXTAREA') return;
      if (tag === 'INPUT' && (target as HTMLInputElement).type !== 'range') return;

      if (e.key === 'Escape' && shelfOpen) {
        setShelfOpen(false);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        dispatch({ type: 'UNDO' });
        return;
      }

      if (e.repeat) return;
      if (e.code in KEYBOARD_CODE_TO_INDEX) {
        const noteIdx = KEYBOARD_CODE_TO_INDEX[e.code];
        const baseMidi = SCALES[state.tape.scale].keyboardMidis[noteIdx];
        if (baseMidi !== undefined) {
          handleNotePress(baseMidi + state.octaveShift * 12);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleNotePress,
    shelfOpen,
    state.octaveShift,
    state.tape.scale,
  ]);

  const hasRecording =
    state.tape.melody.some((cell) => cell.length > 0) ||
    state.tape.fxSteps.some((fx) => fx !== null);

  const stepAutoFx =
    state.isPlaying && state.currentStep >= 0
      ? state.tape.fxSteps[state.currentStep]
      : null;

  const effectivePerfFx: PerformanceFxState = {
    tapeStop: state.perfFx.tapeStop || stepAutoFx === 'tapeStop',
    radio: state.perfFx.radio || stepAutoFx === 'radio',
    stutter: state.perfFx.stutter || stepAutoFx === 'stutter',
  };

  return (
    <div className="min-h-dvh w-full flex flex-col items-center justify-center p-1.5 sm:p-3">
      {/* Main Physical Hardware Chassis — engineered to fit in a single viewport on PC & mobile */}
      <main
        onClick={handleChassisClickCapture}
        className="chassis relative w-full max-w-[1060px] rounded-2xl border border-[#cfc9be] p-2.5 sm:p-4 flex flex-col gap-2 sm:gap-2.5"
      >
        {/* Corner machined screws */}
        <span className="screw absolute top-2.5 left-2.5" aria-hidden="true" />
        <span className="screw absolute top-2.5 right-2.5" aria-hidden="true" />
        <span className="screw absolute bottom-2.5 left-2.5" aria-hidden="true" />
        <span className="screw absolute bottom-2.5 right-2.5" aria-hidden="true" />

        {/* Top Silkscreen Header + Preset Bank */}
        <header className="flex flex-wrap items-center justify-between gap-1.5 px-3 pb-1.5 border-b border-[#d0cabf]">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-[#E24E2A]" />
            <h1 className="font-mono-tech text-xs sm:text-sm font-semibold tracking-[0.14em] text-[#22211f]">
              PT-01
            </h1>
            <span className="hidden sm:inline text-[#b5afa4]">/</span>
            <span className="hidden sm:inline silkscreen">POCKET TAPE STUDIO</span>
          </div>

          <div className="flex items-center gap-1">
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
                  className={`hw-btn px-1.5 sm:px-2 py-0.5 sm:py-1 rounded text-[9px] sm:text-[10px] font-mono-tech font-semibold cursor-pointer border ${
                    isSelected
                      ? 'bg-[#2b2a28] text-[#f3efe8] border-[#181716] hw-btn-pressed'
                      : 'bg-[#e6e1d8] text-[#45413b] border-[#c4beb3] hover:bg-[#ddd7cd]'
                  }`}
                >
                  0{idx + 1}
                </button>
              );
            })}

            <span className="w-px h-4 bg-[#cbc4b8] mx-0.5" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setShelfOpen(true)}
              className="hw-btn px-2 py-0.5 sm:py-1 rounded bg-[#3D6B82] hover:bg-[#345d72] text-white border border-[#2c5061] font-mono-tech text-[9px] sm:text-[10px] font-semibold tracking-wider cursor-pointer"
            >
              SHELF ({state.savedTapes.length})
            </button>
          </div>
        </header>

        {/* Upper Deck: 5-Slot Loop/Game Monitor (5 cols) + Cassette/Transport (4 cols) + OLED (3 cols) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-2 sm:gap-3 items-stretch">
          <div className="lg:col-span-5">
            <MonitorDeck
              bpm={state.tape.bpm}
              tapeStop={state.perfFx.tapeStop}
              isPlaying={state.isPlaying}
              syncWithGame={syncWithGame}
              onToggleSync={handleToggleSync}
              onTogglePlay={handleTogglePlay}
            />
          </div>

          <div className="lg:col-span-4">
            <CassetteDeck
              tapeName={state.tape.name}
              bpm={state.tape.bpm}
              isPlaying={state.isPlaying}
              perfFx={effectivePerfFx}
              canUndo={state.history.length > 0}
              onNameChange={(name) => dispatch({ type: 'SET_TAPE_NAME', name })}
              onTogglePlay={handleTogglePlay}
              onGenerate={() => dispatch({ type: 'GENERATE_PATTERN' })}
              onUndo={() => dispatch({ type: 'UNDO' })}
              onClear={() => dispatch({ type: 'CLEAR_PATTERN' })}
              onPerfFxChange={handlePerfFxChange}
            />
          </div>

          <div className="lg:col-span-3">
            <OledScreen
              bpm={state.tape.bpm}
              swing={state.tape.swing}
              scale={state.tape.scale}
              currentStep={state.currentStep}
              isPlaying={state.isPlaying}
              perfFx={effectivePerfFx}
              statusMessage={state.statusMessage}
              onCycleScale={handleCycleScale}
            />
          </div>
        </section>

        {/* Master Hardware Knob Strip — single 7-column row on both mobile and desktop */}
        <section className="recessed-panel rounded-lg px-1.5 py-2 sm:px-3 sm:py-2 border border-[#cbc5bb] grid grid-cols-7 gap-1 sm:gap-2 items-start justify-items-center">
          <div className="flex flex-col items-center gap-1">
            <RotaryKnob
              label="TEMPO"
              value={state.tape.bpm}
              min={60}
              max={140}
              step={1}
              defaultValue={84}
              accentColor="#E24E2A"
              formatValue={(v) => `${Math.round(v)}`}
              onChange={(bpm) => {
                if (syncWithGame) setSyncWithGame(false);
                dispatch({ type: 'SET_BPM', bpm });
              }}
            />
            <button
              type="button"
              onClick={handleToggleSync}
              title="Sync TEMPO (BPM) live with your downhill ski speed!"
              className={`hw-btn px-2 py-1 rounded-md font-mono-tech text-[8px] sm:text-[9px] font-semibold tracking-wider cursor-pointer border whitespace-nowrap flex items-center gap-1.5 transition-all ${
                syncWithGame
                  ? 'bg-[#D49A2A] text-[#1c1b19] border-[#9e7117] shadow-[0_0_12px_rgba(212,154,42,0.5)] hw-btn-pressed'
                  : 'bg-[#E24E2A] text-white border-[#a83214] hover:bg-[#d64521] shadow-[0_2px_6px_rgba(226,78,42,0.28)]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  syncWithGame
                    ? 'bg-[#1c1b19] animate-pulse'
                    : 'bg-white'
                }`}
              />
              {syncWithGame ? 'SYNCED TO GAME' : 'SYNC WITH GAME'}
            </button>
          </div>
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
            label="WARM"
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
            label="VOL"
            value={state.tape.fx.volume}
            min={0}
            max={1}
            step={0.01}
            defaultValue={0.82}
            accentColor="#2b2a28"
            onChange={(value) => dispatch({ type: 'SET_FX', key: 'volume', value })}
          />
        </section>

        {/* Middle Deck: 4-Track 16-Step Sequencer + Sub-Bass */}
        <section>
          <StepSequencer
            pattern={state.tape.pattern}
            levels={state.tape.levels}
            mutes={state.tape.mutes}
            scale={state.tape.scale}
            subBass={state.tape.subBass}
            currentStep={state.currentStep}
            onToggleStep={(track, step, cycleMode) =>
              dispatch({ type: 'TOGGLE_STEP', track, step, cycleMode })
            }
            onToggleMute={(track) => dispatch({ type: 'TOGGLE_TRACK_MUTE', track })}
            onLevelChange={(track, level) =>
              dispatch({ type: 'SET_TRACK_LEVEL', track, level })
            }
            onToggleSubBass={() => dispatch({ type: 'TOGGLE_SUB_BASS' })}
          />
        </section>

        {/* Lower Deck: Playable Live Synth Keyboard (F-G-H layout) */}
        <section className="px-0.5">
          <MiniKeyboard
            scale={state.tape.scale}
            octaveShift={state.octaveShift}
            synthVoice={state.tape.synthVoice}
            synthLevel={state.tape.synthLevel}
            isRecording={state.isRecording}
            hasMelody={hasRecording}
            activeNotes={activeNotes}
            onNotePress={handleNotePress}
            onCycleVoice={handleCycleVoice}
            onSynthLevelChange={(level) => dispatch({ type: 'SET_SYNTH_LEVEL', level })}
            onShiftOctave={(delta) => dispatch({ type: 'SHIFT_OCTAVE', delta })}
            onToggleRec={() => dispatch({ type: 'TOGGLE_RECORDING' })}
            onClearMelody={() => dispatch({ type: 'CLEAR_MELODY' })}
          />
        </section>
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
