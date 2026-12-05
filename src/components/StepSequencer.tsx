import React, { useState } from 'react';
import { SCALES } from '../data/scales';
import type {
  PatternGrid,
  ScaleId,
  TrackId,
  TrackLevels,
  TrackMutes,
} from '../types/studio';

interface StepSequencerProps {
  pattern: PatternGrid;
  levels: TrackLevels;
  mutes: TrackMutes;
  scale: ScaleId;
  subBass: boolean;
  currentStep: number;
  onToggleStep: (track: TrackId, step: number, cycleMode?: boolean) => void;
  onToggleMute: (track: TrackId) => void;
  onLevelChange: (track: TrackId, level: number) => void;
  onToggleSubBass: () => void;
}

const TRACK_META: {
  id: TrackId;
  label: string;
  activeBg: string;
  activeBorder: string;
  textColor: string;
  hint: string;
}[] = [
  {
    id: 'kick',
    label: 'KICK',
    activeBg: 'bg-[#E24E2A]',
    activeBorder: 'border-[#b93b1d]',
    textColor: 'text-white',
    hint: 'Analog punch kick',
  },
  {
    id: 'snare',
    label: 'SNARE',
    activeBg: 'bg-[#D49A2A]',
    activeBorder: 'border-[#ad7b1b]',
    textColor: 'text-[#1c1b19]',
    hint: 'Dusty boom-bap snare',
  },
  {
    id: 'hat',
    label: 'HAT',
    activeBg: 'bg-[#3D6B82]',
    activeBorder: 'border-[#2c5163]',
    textColor: 'text-white',
    hint: 'Tap: closed hat | Cycle mode or right-click: open hat',
  },
  {
    id: 'keys',
    label: 'KEYS',
    activeBg: 'bg-[#2B2A28]',
    activeBorder: 'border-[#161514]',
    textColor: 'text-[#f2eadc]',
    hint: 'Tap: chord | Cycle mode or right-click: chord I-IV',
  },
];

const ROMAN = ['', 'I', 'II', 'III', 'IV'];

export const StepSequencer: React.FC<StepSequencerProps> = ({
  pattern,
  levels,
  mutes,
  scale,
  subBass,
  currentStep,
  onToggleStep,
  onToggleMute,
  onLevelChange,
  onToggleSubBass,
}) => {
  const [cycleTapMode, setCycleTapMode] = useState(false);
  const chordNames = SCALES[scale].chordNames;

  return (
    <div className="recessed-panel rounded-lg p-2 sm:p-2.5 border border-[#cbc5bb]">
      {/* Top bar: title + sub-bass + mobile tap-mode toggle */}
      <div className="flex flex-col md:flex-row md:items-center gap-1 md:gap-3 mb-1.5">
        <div className="flex items-center justify-between md:w-[126px] shrink-0 gap-1.5">
          <div className="flex items-center gap-1.5">
            <span className="silkscreen">SEQ</span>
            <button
              type="button"
              onClick={onToggleSubBass}
              title="Toggle warm auto sub-bass following chord roots"
              className={`hw-btn px-1.5 py-0.5 rounded text-[8px] font-mono-tech font-semibold border cursor-pointer ${
                subBass
                  ? 'bg-[#2b2a28] text-[#9be4b4] border-[#181716] hw-btn-pressed'
                  : 'bg-[#ebe7df] text-[#6d6860] border-[#c4beb3]'
              }`}
            >
              BASS
            </button>
          </div>
          <span className="hidden md:inline font-mono-tech text-[9px] text-[#7c766d]">
            LVL
          </span>

          {/* Mobile helper toggle for cycling chords / open hi-hats without right-click */}
          <button
            type="button"
            onClick={() => setCycleTapMode((prev) => !prev)}
            className={`md:hidden hw-btn px-2 py-0.5 rounded text-[9px] font-mono-tech font-semibold border cursor-pointer ${
              cycleTapMode
                ? 'bg-[#2b2a28] text-[#f3efe8] border-[#181716] hw-btn-pressed'
                : 'bg-[#ebe7df] text-[#4e4a44] border-[#c4beb3]'
            }`}
          >
            {cycleTapMode ? 'TAP: CHORD / OPEN' : 'TAP: ON / OFF'}
          </button>
        </div>

        {/* 1-to-16 LED & step number bar (visible on both mobile and desktop!) */}
        <div className="grid grid-cols-16 gap-[2px] sm:gap-1 flex-1">
          {Array.from({ length: 16 }, (_, step) => {
            const isBeatStart = step % 4 === 0;
            const isCurrent = step === currentStep;
            return (
              <div
                key={step}
                className={`flex flex-col items-center gap-0.5 sm:gap-1 ${
                  step > 0 && isBeatStart ? 'ml-[1px] sm:ml-0.5' : ''
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full transition-all duration-75 ${
                    isCurrent
                      ? 'bg-[#E24E2A] shadow-[0_0_6px_#E24E2A] scale-125'
                      : isBeatStart
                      ? 'bg-[#8d877d]'
                      : 'bg-[#bab4a9]'
                  }`}
                />
                <span className="font-mono-tech text-[7px] sm:text-[8px] text-[#7a746b] tabular-nums leading-none">
                  {step + 1}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Track rows */}
      <div className="flex flex-col gap-1.5">
        {TRACK_META.map((track) => {
          const isMuted = mutes[track.id];
          return (
            <div
              key={track.id}
              className="flex flex-col md:flex-row md:items-center gap-0.5 md:gap-3"
            >
              {/* Track controls */}
              <div
                className="flex items-center justify-between md:justify-start md:w-[126px] shrink-0 gap-2 md:gap-1.5"
                title={track.hint}
              >
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleMute(track.id)}
                    className={`w-5 h-5 md:w-6 md:h-6 rounded text-[8px] md:text-[9px] font-mono-tech font-semibold border cursor-pointer transition-colors ${
                      isMuted
                        ? 'bg-[#2b2a28] text-[#E24E2A] border-[#181716]'
                        : 'bg-[#eae6df] text-[#4e4a44] border-[#c2bcb2] hover:bg-[#e1dcd3]'
                    }`}
                    title={isMuted ? `Unmute ${track.label}` : `Mute ${track.label}`}
                  >
                    M
                  </button>

                  <span
                    className={`font-mono-tech text-[9px] md:text-[10px] font-semibold w-10 tracking-wider ${
                      isMuted ? 'text-[#9a948a] line-through' : 'text-[#2b2a28]'
                    }`}
                  >
                    {track.label}
                  </span>
                </div>

                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={levels[track.id]}
                  onChange={(e) => onLevelChange(track.id, parseFloat(e.target.value))}
                  aria-label={`${track.label} volume`}
                  className="track-slider w-20 md:w-12"
                />
              </div>

              {/* 16 Step Pads in a single 1..16 row on all screen sizes */}
              <div className="grid grid-cols-16 gap-[2px] sm:gap-1 flex-1">
                {pattern[track.id].map((val, step) => {
                  const isBeatStart = step % 4 === 0;
                  const isActive = val > 0;
                  const isCurrent = step === currentStep;
                  const isBarShade = Math.floor(step / 4) % 2 === 1;

                  let padText = '';
                  let tooltip = `${track.label} step ${step + 1}`;
                  if (track.id === 'keys' && isActive) {
                    padText = ROMAN[val] || 'I';
                    tooltip = `${chordNames[(val - 1) % 4]} — Right-click to change chord`;
                  } else if (track.id === 'hat' && val === 2) {
                    padText = '○';
                    tooltip = 'Open Hi-Hat — Right-click to cycle';
                  } else if (isActive) {
                    padText = '•';
                  }

                  return (
                    <button
                      key={step}
                      type="button"
                      onClick={(e) =>
                        onToggleStep(track.id, step, e.shiftKey || cycleTapMode)
                      }
                      onContextMenu={(e) => {
                        e.preventDefault();
                        onToggleStep(track.id, step, true);
                      }}
                      title={tooltip}
                      className={`step-pad h-6 sm:h-7 rounded-[3px] sm:rounded-[4px] border font-mono-tech text-[8px] sm:text-[10px] font-semibold flex items-center justify-center cursor-pointer px-0 ${
                        step > 0 && isBeatStart ? 'ml-[1px] sm:ml-0.5' : ''
                      } ${
                        isActive
                          ? `${track.activeBg} ${track.activeBorder} ${track.textColor} ${
                              isMuted ? 'opacity-40' : ''
                            }`
                          : isBarShade
                          ? 'bg-[#e7e3db] border-[#c4beb4] text-transparent hover:bg-[#ded9cf]'
                          : 'bg-[#f1ede6] border-[#cbc5bb] text-transparent hover:bg-[#e5e0d7]'
                      } ${
                        isCurrent
                          ? 'ring-1 sm:ring-2 ring-[#E24E2A]/90 ring-offset-1 ring-offset-[#dcd7ce]'
                          : ''
                      }`}
                    >
                      {padText}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
