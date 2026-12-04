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
  const startValRef = useRef(value);

  const normalized = (value - min) / (max - min || 1);
  const angle = -135 + normalized * 270;

  const clampAndSnap = (raw: number) => {
    const clamped = Math.max(min, Math.min(max, raw));
    return Math.round(clamped / step) * step;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    startYRef.current = e.clientY;
    startValRef.current = value;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const deltaY = startYRef.current - e.clientY;
    const range = max - min;
    const next = clampAndSnap(startValRef.current + (deltaY / 130) * range);
    if (next !== value) {
      onChange(next);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setDragging(false);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const direction = e.deltaY < 0 ? 1 : -1;
    const increment = (max - min) / 28;
    onChange(clampAndSnap(value + direction * increment));
  };

  const handleDoubleClick = () => {
    if (defaultValue !== undefined) {
      onChange(defaultValue);
    }
  };

  const displayText = formatValue
    ? formatValue(value)
    : `${Math.round(normalized * 100)}%`;

  return (
    <div className="flex flex-col items-center gap-1.5 select-none">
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
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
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
        title={`${label}: ${displayText} (drag or scroll, double-click to reset)`}
        className="relative w-12 h-12 rounded-full flex items-center justify-center cursor-ns-resize focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E24E2A]"
      >
        {/* Outer dial ticks */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 48 48">
          <circle
            cx="24"
            cy="24"
            r="21"
            fill="none"
            stroke="#c5bfb5"
            strokeWidth="1.5"
            strokeDasharray="2 4"
          />
        </svg>

        {/* Physical knob body */}
        <div
          className="relative w-9 h-9 rounded-full shadow-md border border-[#b5afa4]"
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
