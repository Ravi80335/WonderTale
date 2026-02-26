// components/StarField.tsx — twinkling star field with glow

import { useMemo } from "react";

// 4-pointed sparkle (solid), outlined sparkle, 6-pointed asterisk
const STAR_CHARS = ["✧", "✧", "✦", "✧", "✶"];

interface Star {
  id: number;
  top: string;
  left: string;
  size: number; // font-size in px
  duration: number;
  delay: number;
  opacity: number;
  char: string;
}

function randomBetween(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

export default function StarField({ count = 50 }: { count?: number }) {
  const stars = useMemo<Star[]>(() => {
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      top: `${randomBetween(2, 98)}%`,
      left: `${randomBetween(2, 98)}%`,
      size: randomBetween(7, 16),
      duration: randomBetween(2, 5),
      delay: randomBetween(0, 4),
      opacity: randomBetween(0.25, 0.7),
      char: STAR_CHARS[Math.floor(Math.random() * STAR_CHARS.length)],
    }));
  }, [count]);

  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {stars.map((s) => (
        <span
          key={s.id}
          style={{
            position: "absolute",
            top: s.top,
            left: s.left,
            fontSize: `${s.size}px`,
            lineHeight: 1,
            color: "var(--wt-text-primary)",
            opacity: s.opacity,
            userSelect: "none",
            animation: `wt-star-glow ${s.duration}s ${s.delay}s ease-in-out infinite`,
          }}
        >
          {s.char}
        </span>
      ))}
    </div>
  );
}
