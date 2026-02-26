// components/StarField.tsx — Spec §4.1: 40–60 CSS-animated twinkling star dots

import { useMemo } from 'react';

interface Star {
  id: number;
  top: string;
  left: string;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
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
      size: randomBetween(1, 3),
      duration: randomBetween(2, 5),
      delay: randomBetween(0, 4),
      opacity: randomBetween(0.3, 0.7),
    }));
  }, [count]);

  return (
    <div
      className="pointer-events-none absolute inset-0"
      aria-hidden="true"
    >
      {stars.map((s) => (
        <span
          key={s.id}
          style={{
            position: 'absolute',
            top: s.top,
            left: s.left,
            width: `${s.size}px`,
            height: `${s.size}px`,
            borderRadius: '50%',
            backgroundColor: 'var(--wt-text-primary)',
            opacity: s.opacity,
            animation: `wt-twinkle ${s.duration}s ${s.delay}s ease-in-out infinite`,
          }}
        />
      ))}
    </div>
  );
}
