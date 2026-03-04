// components/AmbientParticles.tsx — Spec §5.2: Canvas 2D ambient particle overlay
// Renders fireflies/stardust/bubbles/snow depending on story theme

import { useEffect, useRef } from 'react';
import type { AmbientScene } from '../types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
}

const SCENE_COLORS: Record<AmbientScene, string[]> = {
  forest:     ['#7FB685', '#FFD166', '#ADCC9B'],
  ocean:      ['#5BE', '#99E', '#AEF'],
  space:      ['#FFF', '#C8C0B8', '#8B9FD4'],
  castle:     ['#D4838F', '#FFD166', '#C8A0E0'],
  underwater: ['#5BE', '#FFF', '#8BE'],
  cave:       ['#8B8898', '#C8C0B8', '#AEA'],
  village:    ['#FFD166', '#7FB685', '#F0B775'],
  night:      ['#FFF8F0', '#FFD166', '#8B9FD4'],
};

function makeParticle(w: number, h: number, colors: string[]): Particle {
  const maxLife = 3000 + Math.random() * 3000;
  return {
    x: Math.random() * w,
    y: Math.random() * h,
    vx: (Math.random() - 0.5) * 0.4,
    vy: (Math.random() - 0.5) * 0.4,
    radius: 1.5 + Math.random() * 2,
    alpha: 0,
    life: 0,
    maxLife,
    color: colors[Math.floor(Math.random() * colors.length)],
  };
}

interface AmbientParticlesProps {
  theme?: AmbientScene;
  count?: number;
}

export default function AmbientParticles({ theme = 'night', count = 35 }: AmbientParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const particles = useRef<Particle[]>([]);
  const lastTime = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const colors = SCENE_COLORS[theme] ?? SCENE_COLORS.night;

    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    particles.current = Array.from({ length: count }, () =>
      makeParticle(canvas.width, canvas.height, colors)
    );

    const tick = (now: number) => {
      const dt = now - (lastTime.current || now);
      lastTime.current = now;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      particles.current.forEach((p, i) => {
        p.x += p.vx;
        p.y += p.vy;
        p.life += dt;

        // fade in and out
        const progress = p.life / p.maxLife;
        p.alpha = progress < 0.2
          ? progress / 0.2
          : progress > 0.8
          ? (1 - progress) / 0.2
          : 1;

        if (p.life >= p.maxLife) {
          particles.current[i] = makeParticle(canvas.width, canvas.height, colors);
          return;
        }

        // wrap edges
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha * 0.7;
        ctx.fill();
        ctx.globalAlpha = 1;
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener('resize', resize);
    };
  }, [theme, count]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 w-full h-full"
      style={{ zIndex: 'var(--wt-z-particles)' }}
      aria-hidden="true"
    />
  );
}
