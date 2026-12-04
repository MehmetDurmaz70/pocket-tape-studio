import React from 'react';
import { SCALES } from '../data/scales';
import type { ScaleId } from '../types/studio';

interface MiniKeyboardProps {
  scale: ScaleId;
  activeNotes: Set<number>;
  onNotePress: (midi: number) => void;
}

const KEY_LAYOUT: {
  index: number;
  isBlack: boolean;
  keyCap: string;
  positionIndex?: number;
}[] = [
  { index: 0, isBlack: false, keyCap: 'A' },
  { index: 1, isBlack: true, keyCap: 'W', positionIndex: 0 },
  { index: 2, isBlack: false, keyCap: 'S' },
  { index: 3, isBlack: true, keyCap: 'E', positionIndex: 1 },
  { index: 4, isBlack: false, keyCap: 'D' },
  { index: 5, isBlack: false, keyCap: 'F' },
  { index: 6, isBlack: true, keyCap: 'T', positionIndex: 3 },
  { index: 7, isBlack: false, keyCap: 'G' },
  { index: 8, isBlack: true, keyCap: 'Y', positionIndex: 4 },
  { index: 9, isBlack: false, keyCap: 'H' },
  { index: 10, isBlack: true, keyCap: 'U', positionIndex: 5 },
  { index: 11, isBlack: false, keyCap: 'J' },
  { index: 12, isBlack: false, keyCap: 'K' },
];

export const KEYBOARD_KEY_TO_INDEX: Record<string, number> = {
  a: 0,
  w: 1,
  s: 2,
  e: 3,
  d: 4,
  f: 5,
  t: 6,
  g: 7,
  y: 8,
  h: 9,
  u: 10,
  j: 11,
  k: 12,
};

export const MiniKeyboard: React.FC<MiniKeyboardProps> = ({
  scale,
  activeNotes,
  onNotePress,
}) => {
  const midis = SCALES[scale].keyboardMidis;
  const whiteKeys = KEY_LAYOUT.filter((k) => !k.isBlack);
  const blackKeys = KEY_LAYOUT.filter((k) => k.isBlack);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="silkscreen">LIVE TAPE SYNTH // 1-OCTAVE</span>
        <span className="font-mono-tech text-[9px] text-[#7a746b]">
          PLAY WITH MOUSE OR KEYS [A-K]
        </span>
      </div>

      <div
        className="relative h-[82px] sm:h-[68px] select-none touch-none"
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* White keys */}
        <div className="grid grid-cols-8 gap-1.5 h-full">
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
                className={`hw-btn touch-none rounded-b-md rounded-t-[3px] border flex flex-col justify-end items-center pb-1.5 cursor-pointer ${
                  isPressed
                    ? 'bg-[#e6dfd3] border-[#a8a196] hw-btn-pressed'
                    : 'bg-[#f8f5ef] hover:bg-[#f2eee7] border-[#c4beb3]'
                }`}
              >
                <span className="font-mono-tech text-[10px] font-semibold text-[#6f6960]">
                  {k.keyCap}
                </span>
              </button>
            );
          })}
        </div>

        {/* Black keys */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[48px] sm:h-[40px]">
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
