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
  const centerRef = useRef({ x: 0, y: 0 });
  const lastAngleRef = useRef<number | null>(null);
  const accumValRef = useRef(value);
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

    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    centerRef.current = { x: cx, y: cy };

    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    lastAngleRef.current = Math.hypot(dx, dy) >= 5 ? Math.atan2(dy, dx) : null;
    accumValRef.current = value;
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    e.preventDefault();

    const dx = e.clientX - centerRef.current.x;
    const dy = e.clientY - centerRef.current.y;
    const dist = Math.hypot(dx, dy);

    // Avoid erratic angle jumps right on the exact center pixel
    if (dist < 6) return;

    const currAngle = Math.atan2(dy, dx);
    if (lastAngleRef.current === null) {
      lastAngleRef.current = currAngle;
      return;
    }

    let deltaAngle = currAngle - lastAngleRef.current;
    if (deltaAngle > Math.PI) deltaAngle -= Math.PI * 2;
    if (deltaAngle < -Math.PI) deltaAngle += Math.PI * 2;
    lastAngleRef.current = currAngle;

    // 270 degrees (1.5 * PI rad) clockwise rotation covers the full min..max sweep
    const sweepRadians = Math.PI * 1.5;
    const range = max - min;
    const nextRaw = Math.max(
      min,
      Math.min(max, accumValRef.current + (deltaAngle / sweepRadians) * range)
    );
    accumValRef.current = nextRaw;

    const snapped = clampAndSnap(nextRaw);
    if (snapped !== value) {
      onChange(snapped);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      setDragging(false);
      lastAngleRef.current = null;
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
    <div className="flex flex-col items-center gap-0.5 select-none">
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
        title={`${label}: ${displayText} (rotate clockwise/counter-clockwise, double-tap to reset)`}
        className={`relative w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E24E2A] ${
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
          className="relative w-7 h-7 sm:w-8 sm:h-8 rounded-full shadow-md border border-[#b5afa4]"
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
            className="absolute left-1/2 top-0.5 sm:top-1 w-1 h-2.5 rounded-full -translate-x-1/2"
            style={{ backgroundColor: accentColor }}
          />
        </div>
      </div>

      <div className="flex flex-col items-center leading-none">
        <span className="font-mono-tech text-[8px] sm:text-[9px] font-semibold tracking-wider text-[#5c5852] uppercase">
          {label}
        </span>
        <span className="font-mono-tech text-[8px] sm:text-[9px] text-[#2c2b29] mt-0.5 tabular-nums">
          {displayText}
        </span>
      </div>
    </div>
  );
};
