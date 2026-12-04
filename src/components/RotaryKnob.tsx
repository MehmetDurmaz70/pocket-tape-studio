import React, { useRef, useState } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  accentColor?: string;
  formatValue?: (val: number) => string;
  onChange: (val: number) => void;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  label,
  value,
  min,
  max,
  step = 0.01,
  defaultValue,
  accentColor = '#E24E2A',
  formatValue,
  onChange,
}) => {
  const [dragging, setDragging] = useState(false);
  const startYRef = useRef(0);
  const startXRef = useRef(0);
  const startValRef = useRef(value);
  const lastTapRef = useRef(0);

  const normalized = (value - min) / (max - min || 1);
  const angle = -135 + normalized * 270;

  const clampAndSnap = (raw: number) => {
    const clamped = Math.max(min, Math.min(max, raw));
    return Math.round(clamped / step) * step;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    const now = Date.now();
    if (defaultValue !== undefined && now - lastTapRef.current < 280) {
      onChange(defaultValue);
      lastTapRef.current = 0;
      return;
    }
    lastTapRef.current = now;

    setDragging(true);
    startYRef.current = e.clientY;
    startXRef.current = e.clientX;
    startValRef.current = value;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    e.preventDefault();
    const deltaY = startYRef.current - e.clientY;
    const deltaX = e.clientX - startXRef.current;
    // Allow natural vertical or horizontal thumb drag on touchscreens
    const combinedDelta = deltaY + deltaX * 0.45;
    const range = max - min;
    const next = clampAndSnap(startValRef.current + (combinedDelta / 120) * range);
    if (next !== value) {
      onChange(next);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      setDragging(false);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const direction = e.deltaY < 0 ? 1 : -1;
    const increment = (max - min) / 28;
    onChange(clampAndSnap(value + direction * increment));
  };

  const displayText = formatValue
    ? formatValue(value)
    : `${Math.round(normalized * 100)}%`;

  return (
    <div className="flex flex-col items-center gap-1 select-none">
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          const inc = (max - min) / 20;
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
            e.preventDefault();
            onChange(clampAndSnap(value + inc));
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
            e.preventDefault();
            onChange(clampAndSnap(value - inc));
          }
        }}
        title={`${label}: ${displayText} (drag or scroll, double-tap to reset)`}
        className={`relative w-14 h-14 sm:w-12 sm:h-12 rounded-full flex items-center justify-center cursor-ns-resize touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E24E2A] ${
          dragging ? 'scale-105' : ''
        } transition-transform`}
      >
        {/* Outer dial ticks */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 48 48">
          <circle
            cx="24"
            cy="24"
            r="21"
            fill="none"
            stroke={dragging ? accentColor : '#c5bfb5'}
            strokeWidth="1.5"
            strokeDasharray="2 4"
          />
        </svg>

        {/* Physical knob body */}
        <div
          className="relative w-10 h-10 sm:w-9 sm:h-9 rounded-full shadow-md border border-[#b5afa4]"
          style={{
            background: 'radial-gradient(circle at 32% 28%, #f7f4ef 0%, #dad5cc 70%, #c6c0b6 100%)',
            boxShadow: dragging
              ? '0 1px 2px rgba(0,0,0,0.35), inset 0 1px 1px rgba(255,255,255,0.85)'
              : '0 3px 5px rgba(0,0,0,0.28), inset 0 1px 1px rgba(255,255,255,0.9)',
            transform: `rotate(${angle}deg)`,
          }}
        >
          {/* Indicator notch */}
          <span
            className="absolute left-1/2 top-1 w-1 h-3 -translate-x-1/2 rounded-full"
            style={{ backgroundColor: accentColor }}
          />
        </div>
      </div>

      <div className="flex flex-col items-center leading-none">
        <span className="silkscreen">{label}</span>
        <span className="font-mono-tech text-[10px] text-[#2c2b29] mt-0.5 tabular-nums">
          {displayText}
        </span>
      </div>
    </div>
  );
};
