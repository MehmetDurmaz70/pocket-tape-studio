import React from 'react';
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
  currentStep: number;
  onToggleStep: (track: TrackId, step: number, cycleMode?: boolean) => void;
  onToggleMute: (track: TrackId) => void;
  onLevelChange: (track: TrackId, level: number) => void;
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
    hint: 'Click: closed hat | Right-click / Shift: open hat',
  },
  {
    id: 'keys',
    label: 'KEYS',
    activeBg: 'bg-[#2B2A28]',
    activeBorder: 'border-[#161514]',
    textColor: 'text-[#f2eadc]',
    hint: 'Click: chord | Right-click / Shift: cycle chord I-IV',
  },
];

const ROMAN = ['', 'I', 'II', 'III', 'IV'];

export const StepSequencer: React.FC<StepSequencerProps> = ({
  pattern,
  levels,
  mutes,
  scale,
  currentStep,
  onToggleStep,
  onToggleMute,
  onLevelChange,
}) => {
  const chordNames = SCALES[scale].chordNames;

  return (
    <div className="recessed-panel rounded-lg p-3 border border-[#cbc5bb]">
      {/* Header row with step LEDs */}
      <div className="flex items-center gap-3 mb-2">
        <div className="w-[126px] shrink-0 flex items-center justify-between">
          <span className="silkscreen">4-TRACK SEQ</span>
          <span className="font-mono-tech text-[9px] text-[#7c766d]">LVL</span>
        </div>

        <div className="grid grid-cols-16 gap-1 flex-1">
          {Array.from({ length: 16 }, (_, step) => {
            const isBeatStart = step % 4 === 0;
            const isCurrent = step === currentStep;
            return (
              <div
                key={step}
                className={`flex flex-col items-center gap-1 ${
                  step > 0 && isBeatStart ? 'ml-0.5' : ''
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
                <span className="font-mono-tech text-[8px] text-[#7a746b] tabular-nums">
                  {step + 1}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Track rows */}
      <div className="flex flex-col gap-2">
        {TRACK_META.map((track) => {
          const isMuted = mutes[track.id];
          return (
            <div key={track.id} className="flex items-center gap-3">
              {/* Track controls */}
              <div
                className="w-[126px] shrink-0 flex items-center gap-1.5"
                title={track.hint}
              >
                <button
                  type="button"
                  onClick={() => onToggleMute(track.id)}
                  className={`w-6 h-6 rounded text-[9px] font-mono-tech font-semibold border cursor-pointer transition-colors ${
                    isMuted
                      ? 'bg-[#2b2a28] text-[#E24E2A] border-[#181716]'
                      : 'bg-[#eae6df] text-[#4e4a44] border-[#c2bcb2] hover:bg-[#e1dcd3]'
                  }`}
                  title={isMuted ? `Unmute ${track.label}` : `Mute ${track.label}`}
                >
                  M
                </button>

                <span
                  className={`font-mono-tech text-[10px] font-semibold w-10 tracking-wider ${
                    isMuted ? 'text-[#9a948a] line-through' : 'text-[#2b2a28]'
                  }`}
                >
                  {track.label}
                </span>

                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={levels[track.id]}
                  onChange={(e) => onLevelChange(track.id, parseFloat(e.target.value))}
                  aria-label={`${track.label} volume`}
                  className="track-slider w-12"
                />
              </div>

              {/* 16 Step Pads */}
              <div className="grid grid-cols-16 gap-1 flex-1">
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
                      onClick={(e) => onToggleStep(track.id, step, e.shiftKey)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        onToggleStep(track.id, step, true);
                      }}
                      title={tooltip}
                      className={`step-pad h-8 rounded-[4px] border font-mono-tech text-[10px] font-semibold flex items-center justify-center cursor-pointer ${
                        step > 0 && isBeatStart ? 'ml-0.5' : ''
                      } ${
                        isActive
                          ? `${track.activeBg} ${track.activeBorder} ${track.textColor} ${
                              isMuted ? 'opacity-40' : ''
                            }`
                          : isBarShade
                          ? 'bg-[#e7e3db] border-[#c4beb4] text-transparent hover:bg-[#ded9cf]'
                          : 'bg-[#f1ede6] border-[#cbc5bb] text-transparent hover:bg-[#e5e0d7]'
                      } ${isCurrent ? 'ring-2 ring-[#E24E2A]/80 ring-offset-1 ring-offset-[#dcd7ce]' : ''}`}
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
