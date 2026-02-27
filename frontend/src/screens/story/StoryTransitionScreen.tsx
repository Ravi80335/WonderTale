// screens/story/StoryTransitionScreen.tsx
// Spec §5.1 LAUNCHING — "The single most important moment in the entire app"
//
// Cinematic 5-phase sequence (all pure Canvas 2D + CSS):
//
//  Phase 1  0–400ms   ~ 12 gold sparks orbit inward from edges → companion
//  Phase 2  400–900ms ~ 80 vortex particles spiral outward + screen darkens
//  Phase 3  900–1200ms~ Magic ring forms at center, brightens to white flash
//  Phase 4  1200–2000ms Flash fades, illustration revealed, particles dissolve
//  Phase 5  1800–2600ms Text panel slides up, companion mini appears, done

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import CompanionPlaceholder from '../../components/CompanionPlaceholder';
import { useApp } from '../../context/AppContext';

interface Props { topic: string; onComplete: () => void }

// ── Config ────────────────────────────────────────────────────────────────
const GOLD   = '#FFD166';
const AMBER  = '#FBA43C';
const CREAM  = '#FFF8F0';
const GOLDEN_ANGLE = 2.39996;

const PHASE_TIMES = {
  VORTEX_START:     300,
  FLASH_START:      850,
  FLASH_PEAK:      1050,
  FLASH_END:       1350,
  ILLUSTRATION:    1250,
  PANEL_SLIDE:     1850,
  CURSOR_APPEAR:   2200,
  COMPLETE:        2600,
} as const;

// ── Utilities ─────────────────────────────────────────────────────────────
function rnd(min: number, max: number) { return Math.random() * (max - min) + min; }
function pickColor() {
  const r = Math.random();
  return r > 0.5 ? GOLD : r > 0.25 ? AMBER : CREAM;
}

// Draw a single star particle with streak (from prevX,prevY → x,y)
function drawParticle(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  px: number, py: number,
  size: number, alpha: number, color: string,
) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(alpha, 1);

  // Streak trail
  const grad = ctx.createLinearGradient(px, py, x, y);
  grad.addColorStop(0, 'transparent');
  grad.addColorStop(1, color);
  ctx.strokeStyle = grad;
  ctx.lineWidth = size * 1.4;
  ctx.lineCap = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(x, y);
  ctx.stroke();

  // Core dot glow
  ctx.shadowBlur = 28;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// Draw concentric magic rings
function drawRings(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number,
  progress: number, // 0→1
) {
  const rings = [80, 140, 200];
  rings.forEach((r, i) => {
    const alpha = Math.max(0, progress - i * 0.15);
    if (alpha <= 0) return;
    const pulse = 1 + 0.05 * Math.sin(Date.now() * 0.006 + i);
    ctx.save();
    ctx.globalAlpha = alpha * 0.7;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2 - i * 0.4;
    ctx.shadowColor = GOLD;
    ctx.shadowBlur = 20;
    ctx.setLineDash([8, 12]);
    ctx.beginPath();
    ctx.arc(cx, cy, r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });
}

// ── Particle type ─────────────────────────────────────────────────────────
interface Pt {
  angle: number; radius: number; speed: number;
  size: number; color: string; alpha: number;
  px: number; py: number; x: number; y: number;
}

// ── Component ─────────────────────────────────────────────────────────────
export default function StoryTransitionScreen({ onComplete }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { currentIllustrationUrl } = useApp();

  const [illustrationVisible, setIllustrationVisible] = useState(false);
  const [showPanel, setShowPanel] = useState(false);
  const [showCursor, setShowCursor] = useState(false);
  const [companionVisible, setCompanionVisible] = useState(true); // fades out on flash
  const [flashOut, setFlashOut] = useState(false);

  useEffect(() => {
    const timers = [
      setTimeout(() => setIllustrationVisible(true), PHASE_TIMES.ILLUSTRATION),
      setTimeout(() => { setCompanionVisible(false); }, PHASE_TIMES.FLASH_START),
      setTimeout(() => setFlashOut(true), PHASE_TIMES.FLASH_END),
      setTimeout(() => setShowPanel(true),   PHASE_TIMES.PANEL_SLIDE),
      setTimeout(() => setShowCursor(true),  PHASE_TIMES.CURSOR_APPEAR),
      setTimeout(() => onComplete(),         PHASE_TIMES.COMPLETE),
    ];
    return () => timers.forEach(clearTimeout);
  }, [onComplete]);

  // ── Canvas ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    resize();
    window.addEventListener('resize', resize);

    const startTime = performance.now();
    let raf: number;
    let vortexAdded = false;

    // Companion center — 35% down, horizontal center
    const getCenter = () => ({ cx: canvas.width / 2, cy: canvas.height * 0.38 });

    // Seed particles: 12 orbiting around companion
    const { cx, cy } = getCenter();
    const seeds: Pt[] = Array.from({ length: 12 }, (_, i) => {
      const angle = (i / 12) * Math.PI * 2;
      const r = 90;
      return {
        angle, radius: r, speed: rnd(3, 5),
        size: rnd(3, 5.5), color: pickColor(), alpha: 1,
        px: cx + Math.cos(angle) * r, py: cy + Math.sin(angle) * r,
        x:  cx + Math.cos(angle) * r, y:  cy + Math.sin(angle) * r,
      };
    });

    // Vortex particles: 80 in fibonacci spiral
    const vortex: Pt[] = Array.from({ length: 80 }, (_, i) => {
      const { cx: vcx, cy: vcy } = getCenter();
      const angle = i * GOLDEN_ANGLE;
      const r = 12 + Math.sqrt(i) * 8;
      return {
        angle, radius: r, speed: rnd(5, 12),
        size: rnd(2, 4.5), color: pickColor(), alpha: 1,
        px: vcx + Math.cos(angle) * r, py: vcy + Math.sin(angle) * r,
        x:  vcx + Math.cos(angle) * r, y:  vcy + Math.sin(angle) * r,
      };
    });

    const all: Pt[] = [...seeds];

    const draw = (now: number) => {
      const elapsed = now - startTime;
      const { cx: dcx, cy: dcy } = getCenter();

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // ── Dark vignette builds gradually 0→900ms ──
      if (elapsed < PHASE_TIMES.FLASH_START) {
        const t = elapsed / PHASE_TIMES.FLASH_START;
        const darkAlpha = t * t * 0.55; // ease-in quad, max ~55%
        ctx.fillStyle = `rgba(8,8,18,${darkAlpha})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      // ── Add vortex particles at 300ms ──
      if (elapsed >= PHASE_TIMES.VORTEX_START && !vortexAdded) {
        all.push(...vortex);
        vortexAdded = true;
      }

      // ── Magic rings form from 700ms ──
      if (elapsed > 700 && elapsed < PHASE_TIMES.FLASH_START) {
        const ringProgress = (elapsed - 700) / (PHASE_TIMES.FLASH_START - 700);
        drawRings(ctx, dcx, dcy, ringProgress);
      }

      // ── Animate particles ──
      const maxR = Math.max(canvas.width, canvas.height) * 0.75;
      const spinRate = elapsed < PHASE_TIMES.VORTEX_START ? 0.025 : 0.045;

      all.forEach(p => {
        p.px = p.x; p.py = p.y;
        p.angle += spinRate;

        // Accelerate outward after vortex start
        const accel = elapsed < PHASE_TIMES.VORTEX_START
          ? 0.4  // seeds orbit slowly
          : 0.8 + (elapsed - PHASE_TIMES.VORTEX_START) / 400;

        p.radius += p.speed * accel * 0.06;
        p.alpha = Math.max(0, 1 - (p.radius / maxR));

        p.x = dcx + Math.cos(p.angle) * p.radius;
        p.y = dcy + Math.sin(p.angle) * p.radius;

        if (p.alpha > 0.01) {
          drawParticle(ctx, p.x, p.y, p.px, p.py, p.size, p.alpha, p.color);
        }
      });

      // ── White-gold flash 850→1350ms, peak at 1050ms ──
      if (elapsed > PHASE_TIMES.FLASH_START && elapsed < PHASE_TIMES.FLASH_END) {
        const buildDur = PHASE_TIMES.FLASH_PEAK - PHASE_TIMES.FLASH_START;
        const fadeDur  = PHASE_TIMES.FLASH_END  - PHASE_TIMES.FLASH_PEAK;
        const flashIn  = Math.min(1, (elapsed - PHASE_TIMES.FLASH_START) / buildDur);
        const flashDecay = elapsed > PHASE_TIMES.FLASH_PEAK
          ? Math.max(0, 1 - (elapsed - PHASE_TIMES.FLASH_PEAK) / fadeDur)
          : 1;
        const intensity = flashIn * flashDecay;

        // Radial glow from center
        const grd = ctx.createRadialGradient(dcx, dcy, 0, dcx, dcy, canvas.height * 0.7);
        grd.addColorStop(0, `rgba(255,252,230,${intensity * 0.97})`);
        grd.addColorStop(0.4, `rgba(255,240,180,${intensity * 0.8})`);
        grd.addColorStop(1, `rgba(255,220,100,${intensity * 0.25})`);
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      if (elapsed < PHASE_TIMES.COMPLETE) raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, []);

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'var(--wt-bg-story)', overflow: 'hidden' }}>

      {/* Illustration — fades in at 1250ms */}
      <AnimatePresence>
        {illustrationVisible && (
          <motion.div
            key="illus"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
            style={{
              position: 'absolute', inset: 0, zIndex: 1,
              background: currentIllustrationUrl
                ? `url(${currentIllustrationUrl}) center/cover`
                : 'var(--wt-gradient-dusk)',
            }}
          />
        )}
      </AnimatePresence>

      {/* Companion — 200px center, fades into flash */}
      <AnimatePresence>
        {companionVisible && (
          <motion.div
            key="companion"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.3 }}
            transition={{ duration: 0.3 }}
            style={{
              position: 'absolute', top: '18%', left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 5,
            }}
          >
            <CompanionPlaceholder state="casting_spell" size={200} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Particle canvas — above illustration, below UI */}
      <canvas
        ref={canvasRef}
        style={{ position: 'fixed', inset: 0, zIndex: 10, pointerEvents: 'none' }}
      />

      {/* Flash overlay handled by canvas radial gradient above */}

      {/* Text panel slides up from bottom at 1850ms */}
      <AnimatePresence>
        {showPanel && (
          <motion.div
            key="panel"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
            style={{
              position: 'fixed', bottom: 0, left: 0, right: 0,
              height: '42vh',
              background: 'linear-gradient(180deg, transparent 0%, rgba(13,13,26,0.85) 28%, rgba(13,13,26,0.92) 100%)',
              backdropFilter: 'blur(3px)',
              zIndex: 30,
              display: 'flex', alignItems: 'flex-end',
              padding: '0 24px calc(88px + env(safe-area-inset-bottom))',
            }}
          >
            <AnimatePresence>
              {showCursor && (
                <motion.span
                  key="cursor"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.4 }}
                  style={{
                    display: 'inline-block',
                    width: 8, height: 8, borderRadius: '50%',
                    background: 'var(--wt-accent-amber)',
                    boxShadow: '0 0 12px rgba(240,183,117,0.8)',
                    animation: 'wt-cursor-glow 2s ease-in-out infinite',
                  }}
                />
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Companion mini — top-right at 2200ms */}
      <AnimatePresence>
        {showCursor && (
          <motion.div
            key="companion-mini"
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 22 }}
            style={{
              position: 'fixed',
              top: 'calc(16px + env(safe-area-inset-top))', right: 16,
              zIndex: 40,
            }}
          >
            <CompanionPlaceholder state="story_idle" size={64} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Suppress unused var */}
      {void flashOut}
    </div>
  );
}
