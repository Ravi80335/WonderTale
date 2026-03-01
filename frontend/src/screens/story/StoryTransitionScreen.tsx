// screens/story/StoryTransitionScreen.tsx
// Spec §5.1 LAUNCHING — "The single most important moment in the entire app"
//
// Frame-accurate 5-phase sequence:
//  Phase 1  0–350ms    12 seeds orbit from companion center, slow & pretty
//  Phase 2  350–850ms  80 vortex particles ignite, streak outward, screen darkens
//  Phase 3  850–1200ms Pure white radial flash builds from center → peaks 1050ms
//  Phase 4  1200–2000ms Flash fades, illustration revealed, particles explode far
//  Phase 5  1800–2600ms Text panel slides up, companion mini + cursor appear
//
// FIXES applied (from 3 user screenshots):
//  • Companion & canvas cy NOW at same point (screen 42% from top, horizontally centered)
//  • Flash: pure white (not cream) at peak, covers whole screen with hard glow
//  • Post-flash: particles multiply speed 8× and fade in 300ms → true explosion

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import CompanionPlaceholder from '../../components/CompanionPlaceholder';
import { useApp } from '../../context/AppContext';
import { useSession } from '../../context/SessionContext';
import { TRANSITION_COMPANION_TOP_PCT } from './VoiceInputScreen';

interface Props { topic: string; onComplete: () => void }

// ── Constants ─────────────────────────────────────────────────────────────────
const COMPANION_TOP_PCT = TRANSITION_COMPANION_TOP_PCT; // synced with VoiceInputScreen

const GOLD   = '#FFD166';
const AMBER  = '#FBA43C';
const CREAM  = '#FFF8F0';
const GOLDEN_ANGLE = 2.39996;

// ── Speed: set < 1 to slow-motion for debugging, 1 = normal ──────────────────
const SPEED_FACTOR = 0.33; // 0.33 = 3× slow-mo — change to 1.0 for production

const T_RAW = {
  VORTEX:      350,
  FLASH_START: 850,
  FLASH_PEAK: 1050,
  FLASH_END:  1300,
  ILLUSTR:    1200,
  PANEL:      1200,  // was 1850 — now 150ms after flash ends
  // CURSOR:     1450,  // was 2200
  DONE:       1450,  // was 2600 — cuts blank-bg idle from 1.3s to 0.75s
};

const T = Object.fromEntries(
  Object.entries(T_RAW).map(([k, v]) => [k, v / SPEED_FACTOR])
) as typeof T_RAW;

// ── Helpers ───────────────────────────────────────────────────────────────────
function rnd(a: number, b: number) { return a + Math.random() * (b - a); }
function pickColor() {
  const r = Math.random();
  return r > 0.5 ? GOLD : r > 0.25 ? AMBER : CREAM;
}

// Draw a particle with a streak (prev → curr)
function drawStreak(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  px: number, py: number,
  size: number, alpha: number, color: string,
) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(alpha, 1);

  // Gradient streak trail
  const len = Math.hypot(x - px, y - py);
  if (len > 1) {
    const grad = ctx.createLinearGradient(px, py, x, y);
    grad.addColorStop(0, 'transparent');
    grad.addColorStop(1, color);
    ctx.strokeStyle = grad;
    ctx.lineWidth   = size * 1.6;
    ctx.lineCap     = 'round';
    ctx.shadowColor = color;
    ctx.shadowBlur  = 20;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  // Core bright dot
  ctx.shadowBlur = 30;
  ctx.fillStyle  = color;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Dashed magic ring
function drawRing(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number,
  r: number, alpha: number, lw: number,
) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth   = lw;
  ctx.shadowColor = GOLD;
  ctx.shadowBlur  = 16;
  ctx.setLineDash([6, 10]);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// ── Particle type ─────────────────────────────────────────────────────────────
interface Pt {
  angle: number; radius: number; baseSpeed: number;
  size: number;  color: string;  alpha: number;
  x: number; y: number; px: number; py: number;
  spawnTime: number; // ms — particle invisible before this
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function StoryTransitionScreen({ onComplete }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { currentIllustrationUrl } = useApp();
  const { greeting } = useSession();

  const [illustrationVisible, setIllustrationVisible] = useState(false);
  const [showPanel,           setShowPanel]           = useState(false);
  const [showCursor, _setShowCursor] = useState(false);
  const [companionOut,        setCompanionOut]        = useState(false);

  // Animation timers — advance to LivingStorybookScreen when sequence completes
  useEffect(() => {
    const timers = [
      setTimeout(() => setCompanionOut(true),       T.FLASH_START),
      setTimeout(() => setIllustrationVisible(true), T.ILLUSTR),
      setTimeout(() => setShowPanel(true),           T.PANEL),
      // setTimeout(() => setShowCursor(true),          T.CURSOR),
      setTimeout(() => onComplete(),                 T.DONE),
    ];
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Canvas animation ───────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width  = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const startTime = performance.now();
    let   raf: number;

    // Center anchored to companion's visual center
    const getCenterY = () => canvas.height * COMPANION_TOP_PCT;
    const getCenterX = () => canvas.width  * 0.5;

    // SEED particles: 12, staggered 40ms apart so they appear one-by-one
    const initSeeds = (): Pt[] => Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      const r = 70;
      const x = getCenterX() + Math.cos(a) * r;
      const y = getCenterY() + Math.sin(a) * r;
      return { angle: a, radius: r, baseSpeed: rnd(2, 4), size: rnd(3, 5), color: pickColor(), alpha: 1, x, y, px: x, py: y, spawnTime: (i * 40) / SPEED_FACTOR };
    });

    // VORTEX particles: 80, fibonacci spiral, staggered 6ms each = 480ms total
    const initVortex = (): Pt[] => Array.from({ length: 80 }, (_, i) => {
      const a = i * GOLDEN_ANGLE;
      const r = 10 + Math.sqrt(i) * 7;
      const x = getCenterX() + Math.cos(a) * r;
      const y = getCenterY() + Math.sin(a) * r;
      return { angle: a, radius: r, baseSpeed: rnd(6, 14), size: rnd(2, 4.5), color: pickColor(), alpha: 1, x, y, px: x, py: y, spawnTime: T.VORTEX + (i * 6) / SPEED_FACTOR };
    });

    const seeds  = initSeeds();
    // Pre-create all particles; vortex hidden until spawnTime
    const active = [...seeds, ...initVortex()];

    const maxR = () => Math.max(canvas.width, canvas.height) * 0.85;

    const draw = (now: number) => {
      const elapsed = now - startTime;
      const cx = getCenterX();
      const cy = getCenterY();

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // ── Dark vignette (0 → FLASH_START) ──────────────────────────────────
      if (elapsed < T.FLASH_START) {
        const t = elapsed / T.FLASH_START;
        ctx.fillStyle = `rgba(8,8,18,${t * t * 0.6})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      // Spawn is handled per-particle via spawnTime — nothing to do here

      // ── Magic rings (700ms → FLASH_START) ────────────────────────────────
      if (elapsed > 700 && elapsed < T.FLASH_START) {
        const rp = Math.min(1, (elapsed - 700) / (T.FLASH_START - 700));
        drawRing(ctx, cx, cy,  80, rp * 0.9, 2.0);
        drawRing(ctx, cx, cy, 140, rp * 0.65, 1.5);
        drawRing(ctx, cx, cy, 200, rp * 0.4, 1.0);
      }

      // ── Update & draw particles ───────────────────────────────────────────
      const isPostFlash = elapsed > T.FLASH_END;
      const spin = elapsed < T.VORTEX ? 0.022 : 0.05;

      active.forEach(p => {
        // Skip particles not yet spawned
        if (elapsed < p.spawnTime) return;
        // Fade in on spawn (first 120ms of each particle's life)
        const lifeElapsed = elapsed - p.spawnTime;
        const spawnAlpha = Math.min(1, lifeElapsed / 120);

        p.px = p.x; p.py = p.y;
        p.angle += spin;

        let speed: number;
        if (elapsed < T.VORTEX) {
          // Phase 1: leisurely orbit
          speed = 0; // seeds orbit at fixed radius
          p.x = cx + Math.cos(p.angle) * p.radius;
          p.y = cy + Math.sin(p.angle) * p.radius;
        } else if (!isPostFlash) {
          // Phase 2: spiral outward, accelerating
          const accel = 0.7 + (elapsed - T.VORTEX) / 350;
          p.radius += p.baseSpeed * accel * 0.05;
          p.x = cx + Math.cos(p.angle) * p.radius;
          p.y = cy + Math.sin(p.angle) * p.radius;
        } else {
          // Phase 4: EXPLOSION — 8× speed, linear outward
          const postElapsed = elapsed - T.FLASH_END;
          p.radius += p.baseSpeed * 8 * 0.05;
          p.x = cx + Math.cos(p.angle) * p.radius;
          p.y = cy + Math.sin(p.angle) * p.radius;
          speed = postElapsed; // used for alpha fade below
          void speed;
        }

        const mr = maxR();
        if (isPostFlash) {
          const postElapsed = elapsed - T.FLASH_END;
          p.alpha = Math.max(0, spawnAlpha * (1 - postElapsed / 350 - p.radius / mr));
        } else {
          p.alpha = Math.max(0, spawnAlpha * (1 - p.radius / mr));
        }

        if (p.alpha > 0.02) {
          drawStreak(ctx, p.x, p.y, p.px, p.py, p.size, p.alpha, p.color);
        }
      });

      // ── WHITE-GOLD FLASH (FLASH_START → FLASH_END) ───────────────────────
      if (elapsed > T.FLASH_START && elapsed < T.FLASH_END + 50) {
        const buildDur  = T.FLASH_PEAK - T.FLASH_START;
        const fadeDur   = T.FLASH_END  - T.FLASH_PEAK;
        const buildNorm = Math.min(1, (elapsed - T.FLASH_START) / buildDur);
        const fadeNorm  = elapsed > T.FLASH_PEAK
          ? Math.max(0, 1 - (elapsed - T.FLASH_PEAK) / fadeDur)
          : 1;
        const intensity = buildNorm * fadeNorm;

        // Radial: pure white core → gold rim
        const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, canvas.height * 0.85);
        grd.addColorStop(0,    `rgba(255,255,255,${intensity * 1.0})`);  // pure white
        grd.addColorStop(0.25, `rgba(255,252,220,${intensity * 0.95})`);
        grd.addColorStop(0.55, `rgba(255,220,100,${intensity * 0.7})`);  // gold
        grd.addColorStop(1,    `rgba(255,180, 60,${intensity * 0.15})`); // amber edge
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      if (elapsed < T.DONE) raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, []);

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'var(--wt-bg-story)', overflow: 'hidden' }}>

      {/* Story illustration — fades in behind particles after flash */}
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

      {/* Companion — plain div owns centering; motion.div only animates opacity/scale */}
      <AnimatePresence>
        {!companionOut && (
          <div style={{
            position: 'absolute',
            top: `calc(${COMPANION_TOP_PCT * 100}% - 100px)`,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 5, pointerEvents: 'none',
          }}>
            <motion.div
              key="companion"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.4 }}
              transition={{ duration: 0.3 }}
            >
              <CompanionPlaceholder state="casting_spell" size={200} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Agent greeting — fades in below companion, fades out with the flash */}
      <AnimatePresence>
        {greeting && !companionOut && (
          <motion.div
            key="greeting"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            style={{
              position: 'fixed',
              top: `calc(${COMPANION_TOP_PCT * 100}% + 112px)`,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 6,
              textAlign: 'center',
              padding: '0 36px',
              maxWidth: 340,
              pointerEvents: 'none',
            }}
          >
            <p style={{
              fontFamily: 'var(--wt-font-display)',
              fontSize: 16,
              fontWeight: 500,
              color: 'rgba(255,248,240,0.92)',
              lineHeight: 1.5,
              textShadow: '0 0 24px rgba(139,159,212,0.5), 0 2px 8px rgba(0,0,0,0.6)',
              margin: 0,
            }}>
              {greeting}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Particle canvas — sits above illustration */}
      <canvas
        ref={canvasRef}
        style={{ position: 'fixed', inset: 0, zIndex: 10, pointerEvents: 'none' }}
      />

      {/* Text panel slides up from bottom */}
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
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }}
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

      {/* Companion mini fades in top-right at 2200ms */}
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
    </div>
  );
}
