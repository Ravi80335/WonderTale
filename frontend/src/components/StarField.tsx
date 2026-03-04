// components/StarField.tsx — twinkling star field, ~1/3 stars drift slowly

import { useMemo } from "react";

const STAR_CHARS = ["✧", "✧", "✦", "✧", "✶"];

interface Star {
  id: number;
  top: number; // % value (numeric so we can animate offset)
  left: number;
  size: number;
  twinkleDuration: number;
  twinkleDelay: number;
  opacity: number;
  char: string;
  drifts: boolean;
  driftX: number; // px range for drift (negative = left)
  driftY: number;
  driftDuration: number;
  driftDelay: number;
}

function rnd(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

export default function StarField({ count = 50 }: { count?: number }) {
  const stars = useMemo<Star[]>(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        top: rnd(2, 98),
        left: rnd(2, 98),
        size: rnd(7, 16),
        twinkleDuration: rnd(6, 14),
        twinkleDelay: rnd(0, 10),
        opacity: rnd(0.25, 0.7),
        char: STAR_CHARS[Math.floor(Math.random() * STAR_CHARS.length)],
        // Every 3rd star drifts
        drifts: i % 3 === 0,
        driftX: rnd(-14, 14),
        driftY: rnd(-10, 10),
        driftDuration: rnd(12, 24),
        driftDelay: rnd(0, 8),
      })),
    [count],
  );

  return (
    <>
      {/* keyframes injected once */}
      <style>{`
        @keyframes wt-drift {
          0%   { transform: translate(0px, 0px); }
          25%  { transform: translate(var(--dx), calc(var(--dy) * 0.5)); }
          50%  { transform: translate(calc(var(--dx) * 0.4), var(--dy)); }
          75%  { transform: translate(calc(var(--dx) * -0.3), calc(var(--dy) * 0.3)); }
          100% { transform: translate(0px, 0px); }
        }
      `}</style>

      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {stars.map((s) => (
          <span
            key={s.id}
            style={{
              position: "absolute",
              top: `${s.top}%`,
              left: `${s.left}%`,
              fontSize: `${s.size}px`,
              lineHeight: 1,
              color: "var(--wt-text-primary)",
              opacity: s.opacity,
              userSelect: "none",
              // Twinkling on all stars
              animation: s.drifts
                ? `wt-star-glow ${s.twinkleDuration}s ${s.twinkleDelay}s ease-in-out infinite,
                   wt-drift ${s.driftDuration}s ${s.driftDelay}s ease-in-out infinite`
                : `wt-star-glow ${s.twinkleDuration}s ${s.twinkleDelay}s ease-in-out infinite`,
              // CSS custom props for drift distance
              ...(s.drifts
                ? {
                    ["--dx" as never]: `${s.driftX}px`,
                    ["--dy" as never]: `${s.driftY}px`,
                  }
                : {}),
            }}
          >
            {s.char}
          </span>
        ))}
      </div>
    </>
  );
}
