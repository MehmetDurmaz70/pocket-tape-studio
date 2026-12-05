import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../audio/engine';
import { SCALES } from '../data/scales';
import type { PerformanceFxState, ScaleId } from '../types/studio';

interface OledScreenProps {
  bpm: number;
  swing: number;
  scale: ScaleId;
  currentStep: number;
  isPlaying: boolean;
  perfFx: PerformanceFxState;
  statusMessage: string;
  onCycleScale: () => void;
}

export const OledScreen: React.FC<OledScreenProps> = ({
  bpm,
  swing,
  scale,
  currentStep,
  isPlaying,
  perfFx,
  statusMessage,
  onCycleScale,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scaleInfo = SCALES[scale];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameId = 0;
    const buffer = new Uint8Array(512);

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Subtle scope grid lines
      ctx.strokeStyle = 'rgba(130, 214, 163, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      for (let x = 1; x < 8; x++) {
        const px = (w / 8) * x;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, h);
      }
      ctx.stroke();

      const analyser = audioEngine.getAnalyser();
      ctx.beginPath();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = perfFx.tapeStop
        ? '#E24E2A'
        : perfFx.radio
        ? '#E5B454'
        : '#8BE0A8';

      if (analyser) {
        analyser.getByteTimeDomainData(buffer);
        const slice = w / buffer.length;
        for (let i = 0; i < buffer.length; i++) {
          const v = (buffer[i] - 128) / 128;
          const y = h / 2 + v * (h * 0.42);
          if (i === 0) ctx.moveTo(0, y);
          else ctx.lineTo(i * slice, y);
        }
      } else {
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
      }
      ctx.stroke();

      frameId = window.requestAnimationFrame(draw);
    };

    frameId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(frameId);
  }, [perfFx.radio, perfFx.tapeStop]);

  const stepLabel = currentStep >= 0 ? String(currentStep + 1).padStart(2, '0') : '--';

  return (
    <div className="oled-screen rounded-lg p-2 sm:p-2.5 border border-[#2e312d] flex flex-col justify-between gap-1.5 h-full">
      {/* Top OLED telemetry bar */}
      <div className="flex items-center justify-between gap-1.5 font-mono-tech text-[10px] text-[#9be4b4]">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isPlaying ? 'bg-[#E24E2A] shadow-[0_0_6px_#E24E2A]' : 'bg-[#425247]'
              }`}
            />
            <span className="text-[#dce8df] font-semibold tabular-nums">{bpm} BPM</span>
          </span>
          <span className="text-[#5e7365]">|</span>
          <span className="text-[#87a892] tabular-nums">SWG {Math.round(swing * 200)}%</span>
        </div>

        <button
          type="button"
          onClick={onCycleScale}
          title={`${scaleInfo.name} — Click to switch chord key (8 keys)`}
          className="px-2 py-0.5 rounded bg-[#2a2417] hover:bg-[#3c321e] active:scale-95 text-[#f5cb6e] border border-[#d49a2a]/60 shadow-[0_0_8px_rgba(212,154,42,0.18)] transition-all cursor-pointer text-[9px] font-semibold tracking-wider flex items-center gap-1"
        >
          <span className="text-[#b89143]">KEY</span>
          <span>{scaleInfo.shortName}</span>
          <span className="text-[8px] opacity-80">▾</span>
        </button>
      </div>

      {/* Live Oscilloscope Canvas */}
      <div className="relative rounded bg-[#0c0f0d] border border-[#1f2922] overflow-hidden h-[34px] lg:h-[96px]">
        <canvas
          ref={canvasRef}
          width={320}
          height={96}
          className="w-full h-full block"
        />
        <div className="absolute top-1 right-1.5 flex items-center gap-1 font-mono-tech text-[8px]">
          {perfFx.tapeStop && (
            <span className="px-1 rounded bg-[#E24E2A]/25 text-[#ff8668] border border-[#E24E2A]/40">
              STOP
            </span>
          )}
          {perfFx.radio && (
            <span className="px-1 rounded bg-[#D49A2A]/25 text-[#f2cb79] border border-[#D49A2A]/40">
              AM
            </span>
          )}
          {perfFx.stutter && (
            <span className="px-1 rounded bg-[#3D6B82]/35 text-[#8cc8e6] border border-[#3D6B82]/50">
              1/32
            </span>
          )}
        </div>
      </div>

      {/* Bottom status line */}
      <div className="flex items-center justify-between gap-2 font-mono-tech text-[9px]">
        <span className="text-[#88a893] truncate">{statusMessage}</span>
        <span className="text-[#dce8df] shrink-0 tabular-nums">
          {stepLabel}/16
        </span>
      </div>
    </div>
  );
};
