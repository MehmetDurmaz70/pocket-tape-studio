import React from 'react';
import { SCALES } from '../data/scales';
import type { ScaleId, SynthVoiceId } from '../types/studio';

interface MiniKeyboardProps {
  scale: ScaleId;
  octaveShift: number;
  synthVoice: SynthVoiceId;
  synthLevel: number;
  isRecording: boolean;
  hasMelody: boolean;
  activeNotes: Set<number>;
  onNotePress: (midi: number) => void;
  onCycleVoice: () => void;
  onSynthLevelChange: (level: number) => void;
  onShiftOctave: (delta: number) => void;
  onToggleRec: () => void;
  onClearMelody: () => void;
}

const KEY_LAYOUT: {
  index: number;
  isBlack: boolean;
  keyCap: string;
  positionIndex?: number;
}[] = [
  { index: 0, isBlack: false, keyCap: 'F' },
  { index: 1, isBlack: true, keyCap: 'T', positionIndex: 0 },
  { index: 2, isBlack: false, keyCap: 'G' },
  { index: 3, isBlack: true, keyCap: 'Y', positionIndex: 1 },
  { index: 4, isBlack: false, keyCap: 'H' },
  { index: 5, isBlack: false, keyCap: 'J' },
  { index: 6, isBlack: true, keyCap: 'U', positionIndex: 3 },
  { index: 7, isBlack: false, keyCap: 'K' },
  { index: 8, isBlack: true, keyCap: 'O', positionIndex: 4 },
  { index: 9, isBlack: false, keyCap: 'L' },
  { index: 10, isBlack: true, keyCap: 'P', positionIndex: 5 },
  { index: 11, isBlack: false, keyCap: ';' },
  { index: 12, isBlack: false, keyCap: "'" },
];

// Uses physical key codes starting from F-G-H so W-A-S-D and Space remain free for games
export const KEYBOARD_CODE_TO_INDEX: Record<string, number> = {
  KeyF: 0,
  KeyT: 1,
  KeyG: 2,
  KeyY: 3,
  KeyH: 4,
  KeyJ: 5,
  KeyU: 6,
  KeyK: 7,
  KeyO: 8,
  KeyL: 9,
  KeyP: 10,
  Semicolon: 11,
  Quote: 12,
};

export const MiniKeyboard: React.FC<MiniKeyboardProps> = ({
  scale,
  octaveShift,
  synthVoice,
  synthLevel,
  isRecording,
  hasMelody,
  activeNotes,
  onNotePress,
  onCycleVoice,
  onSynthLevelChange,
  onShiftOctave,
  onToggleRec,
  onClearMelody,
}) => {
  const midis = SCALES[scale].keyboardMidis.map((m) => m + octaveShift * 12);
  const whiteKeys = KEY_LAYOUT.filter((k) => !k.isBlack);
  const blackKeys = KEY_LAYOUT.filter((k) => k.isBlack);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <span className="silkscreen">SYNTH</span>

          <button
            type="button"
            onClick={onCycleVoice}
            title="Click to cycle 6 synth voices (Rhodes / Bell / Lead / Organ / Pluck / 8-Bit)"
            className="hw-btn px-1.5 py-0.5 rounded bg-[#e6e1d8] hover:bg-[#ddd7cd] text-[#2b2a28] border border-[#c4beb3] font-mono-tech text-[8px] sm:text-[9px] font-semibold uppercase cursor-pointer"
          >
            {synthVoice === '8bit' ? '8-BIT' : synthVoice} ▾
          </button>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onShiftOctave(-1)}
              disabled={octaveShift <= -2}
              className="hw-btn w-5 h-4 rounded bg-[#e6e1d8] disabled:opacity-40 text-[#2b2a28] border border-[#c4beb3] font-mono-tech text-[9px] font-semibold cursor-pointer disabled:cursor-not-allowed"
              title="Octave down (-2..+2)"
            >
              -
            </button>
            <span className="font-mono-tech text-[8px] sm:text-[9px] text-[#5c5852] w-8 text-center tabular-nums">
              OCT{octaveShift >= 0 ? `+${octaveShift}` : octaveShift}
            </span>
            <button
              type="button"
              onClick={() => onShiftOctave(1)}
              disabled={octaveShift >= 2}
              className="hw-btn w-5 h-4 rounded bg-[#e6e1d8] disabled:opacity-40 text-[#2b2a28] border border-[#c4beb3] font-mono-tech text-[9px] font-semibold cursor-pointer disabled:cursor-not-allowed"
              title="Octave up (-2..+2)"
            >
              +
            </button>
          </div>
          <div className="flex items-center gap-1 ml-1" title="Piano / Synth volume">
            <span className="font-mono-tech text-[8px] text-[#7a746b]">LVL</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={synthLevel}
              onChange={(e) => onSynthLevelChange(parseFloat(e.target.value))}
              onPointerUp={(e) => e.currentTarget.blur()}
              aria-label="Synth volume"
              className="track-slider w-14 sm:w-16"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="hidden sm:inline font-mono-tech text-[8px] text-[#7a746b]">
            KEYS [F–&apos;]
          </span>

          <button
            type="button"
            onClick={onToggleRec}
            title="Record live piano melody & FX (Tape Stop / Radio / Stutter) into loop"
            className={`hw-btn px-2.5 py-0.5 rounded font-mono-tech text-[9px] sm:text-[10px] font-bold tracking-widest flex items-center gap-1.5 cursor-pointer border transition-all ${
              isRecording
                ? 'bg-[#D49A2A] text-[#1c1b19] border-[#9e7117] ring-2 ring-[#D49A2A]/45 hw-btn-pressed'
                : 'bg-[#E24E2A] hover:bg-[#d64521] text-white border-[#b93a1b]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isRecording
                  ? 'bg-[#1c1b19] animate-pulse'
                  : 'bg-white shadow-[0_0_5px_rgba(255,255,255,0.85)]'
              }`}
            />
            {isRecording ? 'REC ON' : 'REC'}
          </button>

          {hasMelody && (
            <button
              type="button"
              onClick={onClearMelody}
              title="Clear recorded melody & FX automation"
              className="hw-btn px-1.5 py-0.5 rounded bg-[#2b2a28] text-[#f3efe8] border border-[#181716] font-mono-tech text-[8px] sm:text-[9px] font-semibold cursor-pointer"
            >
              CLR REC
            </button>
          )}
        </div>
      </div>

      <div
        className="relative h-[56px] sm:h-[60px] select-none touch-none"
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* White keys */}
        <div className="grid grid-cols-8 gap-1 sm:gap-1.5 h-full">
          {whiteKeys.map((k) => {
            const midi = midis[k.index];
            const isPressed = activeNotes.has(midi);
            return (
              <button
                key={k.index}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onNotePress(midi);
                }}
                className={`hw-btn touch-none rounded-b-md rounded-t-[3px] border flex flex-col justify-end items-center pb-1 cursor-pointer ${
                  isPressed
                    ? 'bg-[#e6dfd3] border-[#a8a196] hw-btn-pressed'
                    : 'bg-[#f8f5ef] hover:bg-[#f2eee7] border-[#c4beb3]'
                }`}
              >
                <span className="font-mono-tech text-[9px] sm:text-[10px] font-semibold text-[#6f6960]">
                  {k.keyCap}
                </span>
              </button>
            );
          })}
        </div>

        {/* Black keys */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[32px] sm:h-[34px]">
          {blackKeys.map((k) => {
            const midi = midis[k.index];
            const isPressed = activeNotes.has(midi);
            const leftPercent = ((k.positionIndex! + 1) / 8) * 100;
            return (
              <button
                key={k.index}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onNotePress(midi);
                }}
                style={{ left: `calc(${leftPercent}% - 4.4%)`, width: '8.8%' }}
                className={`pointer-events-auto absolute top-0 h-full hw-btn touch-none rounded-b-md rounded-t-[2px] border flex flex-col justify-end items-center pb-1 cursor-pointer ${
                  isPressed
                    ? 'bg-[#E24E2A] border-[#b4391b] text-white hw-btn-pressed'
                    : 'bg-[#2a2927] hover:bg-[#383633] border-[#151413] text-[#c7c1b8]'
                }`}
              >
                <span className="font-mono-tech text-[9px] font-semibold">
                  {k.keyCap}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
