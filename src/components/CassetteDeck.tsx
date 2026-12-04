import React from 'react';
import type { PerformanceFxState } from '../types/studio';

interface CassetteDeckProps {
  tapeName: string;
  bpm: number;
  isPlaying: boolean;
  perfFx: PerformanceFxState;
  canUndo: boolean;
  onNameChange: (name: string) => void;
  onTogglePlay: () => void;
  onGenerate: () => void;
  onUndo: () => void;
  onClear: () => void;
  onPerfFxChange: (key: keyof PerformanceFxState, active: boolean) => void;
}

const TapeReel: React.FC<{ spinning: boolean; durationSec: number }> = ({
  spinning,
  durationSec,
}) => (
  <div
    className={`w-10 h-10 rounded-full border-2 border-[#3c3935] bg-[#1a1918] flex items-center justify-center ${
      spinning ? 'reel-spin' : ''
    }`}
    style={{
      animationDuration: `${durationSec}s`,
      animationPlayState: spinning ? 'running' : 'paused',
    }}
  >
    <svg viewBox="0 0 36 36" className="w-7 h-7">
      <circle cx="18" cy="18" r="14" fill="none" stroke="#d9d4cb" strokeWidth="2.2" />
      <circle cx="18" cy="18" r="5" fill="#2b2926" stroke="#eae6df" strokeWidth="1.5" />
      <line x1="18" y1="4" x2="18" y2="11" stroke="#eae6df" strokeWidth="2.2" />
      <line x1="6" y1="25" x2="12" y2="21.5" stroke="#eae6df" strokeWidth="2.2" />
      <line x1="30" y1="25" x2="24" y2="21.5" stroke="#eae6df" strokeWidth="2.2" />
    </svg>
  </div>
);

export const CassetteDeck: React.FC<CassetteDeckProps> = ({
  tapeName,
  bpm,
  isPlaying,
  perfFx,
  canUndo,
  onNameChange,
  onTogglePlay,
  onGenerate,
  onUndo,
  onClear,
  onPerfFxChange,
}) => {
  const baseDuration = Math.max(1.2, 240 / bpm);
  const reelDuration = perfFx.tapeStop ? baseDuration * 4.5 : baseDuration;

  const holdProps = (key: keyof PerformanceFxState) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      onPerfFxChange(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      onPerfFxChange(key, false);
    },
    onPointerCancel: () => onPerfFxChange(key, false),
    onContextMenu: (e: React.MouseEvent<HTMLButtonElement>) => e.preventDefault(),
  });

  return (
    <div className="flex flex-col gap-3">
      {/* Cassette Shell Window */}
      <div className="rounded-lg bg-[#242321] p-3 border border-[#3a3834] shadow-inner relative overflow-hidden">
        {/* Editable Paper Label */}
        <div className="bg-[#f4efe4] rounded px-2.5 py-1.5 mb-2.5 border border-[#cfc8b8] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="font-mono-tech text-[9px] font-semibold px-1 py-0.5 rounded bg-[#E24E2A] text-white shrink-0">
              A
            </span>
            <input
              type="text"
              value={tapeName}
              maxLength={22}
              onChange={(e) => onNameChange(e.target.value)}
              aria-label="Cassette tape label"
              placeholder="NAME YOUR TAPE..."
              className="w-full bg-transparent font-mono-tech text-xs font-semibold text-[#232220] tracking-wider uppercase focus:outline-none border-b border-transparent focus:border-[#E24E2A]"
            />
          </div>
          <span className="font-mono-tech text-[9px] text-[#7a746a] shrink-0">
            C-60
          </span>
        </div>

        {/* Transparent Reel Window */}
        <div className="rounded bg-[#171615] border border-[#35332f] px-4 py-2.5 flex items-center justify-between relative">
          <TapeReel spinning={isPlaying} durationSec={reelDuration} />

          {/* Center tape spool indicator */}
          <div className="flex flex-col items-center gap-1 px-2">
            <div className="w-20 h-3 rounded-sm bg-[#2c2520] border border-[#463b33] overflow-hidden flex items-center">
              <div
                className="h-full bg-[#6e4b35] transition-all duration-300"
                style={{ width: isPlaying ? '62%' : '45%' }}
              />
            </div>
            <span className="font-mono-tech text-[8px] tracking-widest text-[#7c776f]">
              TYPE II CHROME
            </span>
          </div>

          <TapeReel spinning={isPlaying} durationSec={reelDuration} />
        </div>
      </div>

      {/* Transport + Momentary Performance FX */}
      <div className="grid grid-cols-12 gap-2">
        <button
          type="button"
          onClick={onTogglePlay}
          className={`col-span-5 hw-btn rounded-md py-2 px-3 font-mono-tech text-xs font-semibold tracking-wider flex items-center justify-center gap-2 cursor-pointer border ${
            isPlaying
              ? 'bg-[#2b2a28] text-[#f5f2ec] border-[#181716] hw-btn-pressed'
              : 'bg-[#E24E2A] text-white border-[#bd3c1d] hover:bg-[#d84724]'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              isPlaying ? 'bg-[#E24E2A] shadow-[0_0_6px_#E24E2A]' : 'bg-white'
            }`}
          />
          {isPlaying ? 'STOP' : 'PLAY'}
        </button>

        <button
          type="button"
          onClick={onGenerate}
          title="Generate a fresh lo-fi groove"
          className="col-span-3 hw-btn rounded-md py-2 px-2 bg-[#D49A2A] hover:bg-[#c88f23] text-[#1f1e1c] border border-[#b4801d] font-mono-tech text-[11px] font-semibold tracking-wider cursor-pointer"
        >
          GEN
        </button>

        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo last pattern edit (Ctrl+Z)"
          className="col-span-2 hw-btn rounded-md py-2 px-1.5 bg-[#e0dbd2] hover:bg-[#d6d0c5] disabled:opacity-45 text-[#2b2a28] border border-[#bdb6ab] font-mono-tech text-[10px] font-semibold cursor-pointer disabled:cursor-not-allowed"
        >
          UNDO
        </button>

        <button
          type="button"
          onClick={onClear}
          title="Clear all steps"
          className="col-span-2 hw-btn rounded-md py-2 px-1.5 bg-[#e0dbd2] hover:bg-[#d6d0c5] text-[#2b2a28] border border-[#bdb6ab] font-mono-tech text-[10px] font-semibold cursor-pointer"
        >
          CLR
        </button>

        {/* Hold-to-trigger Performance FX */}
        <button
          type="button"
          {...holdProps('tapeStop')}
          title="Hold for cassette motor brake effect"
          className={`col-span-4 hw-btn touch-none rounded-md py-2 sm:py-1.5 px-1.5 sm:px-2 font-mono-tech text-[9px] sm:text-[10px] font-semibold tracking-wider cursor-pointer border ${
            perfFx.tapeStop
              ? 'bg-[#E24E2A] text-white border-[#b93b1d] hw-btn-pressed'
              : 'bg-[#343230] text-[#e7e2da] border-[#21201e] hover:bg-[#3f3d3a]'
          }`}
        >
          TAPE STOP
        </button>

        <button
          type="button"
          {...holdProps('radio')}
          title="Hold for AM radio bandpass filter"
          className={`col-span-4 hw-btn touch-none rounded-md py-2 sm:py-1.5 px-1.5 sm:px-2 font-mono-tech text-[9px] sm:text-[10px] font-semibold tracking-wider cursor-pointer border ${
            perfFx.radio
              ? 'bg-[#D49A2A] text-[#1d1c1a] border-[#ae7c1d] hw-btn-pressed'
              : 'bg-[#343230] text-[#e7e2da] border-[#21201e] hover:bg-[#3f3d3a]'
          }`}
        >
          AM RADIO
        </button>

        <button
          type="button"
          {...holdProps('stutter')}
          title="Hold for 1/32 beat repeat glitch"
          className={`col-span-4 hw-btn touch-none rounded-md py-2 sm:py-1.5 px-1.5 sm:px-2 font-mono-tech text-[9px] sm:text-[10px] font-semibold tracking-wider cursor-pointer border ${
            perfFx.stutter
              ? 'bg-[#3D6B82] text-white border-[#2e5264] hw-btn-pressed'
              : 'bg-[#343230] text-[#e7e2da] border-[#21201e] hover:bg-[#3f3d3a]'
          }`}
        >
          STUTTER
        </button>
      </div>
    </div>
  );
};
