// components/story/StoryActionButton.tsx
// Reusable 80px circular action button with pulsing glow + scale + orbiting sparkle dots.
// Animation pattern taken from the original working Wand button:
//   — both boxShadow and scale always loop as keyframe arrays
//   — `invitation` flips to faster / larger values for the attention burst

import type { ReactNode } from "react";
import { motion } from "framer-motion";

// ── Orbiting sparkle dots ─────────────────────────────────────────────────────
function Sparkles({ active, color }: { active: boolean; color: string }) {
  if (!active) return null;
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {[0, 1, 2, 3].map((i) => (
        <motion.div
          key={i}
          animate={{ rotate: 360 }}
          transition={{
            duration: 2 + i * 0.3,
            repeat: Infinity,
            ease: "linear",
            delay: i * 0.5,
          }}
          style={{
            position: "absolute",
            inset: -8,
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "center",
          }}
        >
          <motion.div
            animate={{ opacity: [0.6, 1, 0.6], scale: [0.8, 1.2, 0.8] }}
            transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.4 }}
            style={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: color,
              boxShadow: `0 0 8px ${color}`,
              marginTop: -3,
            }}
          />
        </motion.div>
      ))}
    </div>
  );
}

// ── Props ─────────────────────────────────────────────────────────────────────
interface Props {
  /** Icon/SVG to render inside the button */
  icon: ReactNode;
  /** CSS background of the circle, e.g. "var(--wt-accent-gold)" or "#6B1E3A" */
  background: string;
  /** RGB triplet string for the glow, e.g. "255,209,102" */
  glowRgb: string;
  /** CSS color string for orbiting sparkle dots, e.g. "#E8607A" */
  sparkleColor: string;
  onClick: () => void;
  ariaLabel: string;
  /** When true, fires the attention burst animation */
  invitation?: boolean;
  /** Idle glow cycle duration in seconds (default 2.6) */
  idleDuration?: number;
  /** Invitation burst cycle duration in seconds (default 1.2) */
  activeDuration?: number;
  /** Spring entrance delay in seconds (default 0) */
  enterDelay?: number;
  /** When false, button sits still until invitation fires — no idle breathing (default true) */
  breathe?: boolean;
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function StoryActionButton({
  icon,
  background,
  glowRgb,
  sparkleColor,
  onClick,
  ariaLabel,
  invitation = false,
  idleDuration = 2.6,
  activeDuration = 1.2,
  enterDelay = 0,
  breathe = true,
}: Props) {
  // Idle values — subtle breathing scale + soft glow
  const idleScale:  [number, number, number] = [1, 1.04, 1];
  const idleGlow = [
    `0 0 18px rgba(${glowRgb},0.4)`,
    `0 0 36px rgba(${glowRgb},0.72)`,
    `0 0 18px rgba(${glowRgb},0.4)`,
  ];

  // Active values — aggressive burst scale + blazing glow
  const activeScale: [number, number, number] = [1, 1.1, 1];
  const activeGlow = [
    `0 0 40px rgba(${glowRgb},0.7)`,
    `0 0 75px rgba(${glowRgb},1)`,
    `0 0 40px rgba(${glowRgb},0.7)`,
  ];

  // When breathe=false and no invitation: button is completely still
  const animating = invitation || breathe;
  const currentScale     = invitation ? activeScale : (breathe ? idleScale : 1);
  const currentGlow      = invitation ? activeGlow  : (breathe ? idleGlow  : `0 0 10px rgba(${glowRgb},0.18)`);
  const currentDuration  = invitation ? activeDuration : idleDuration;

  return (
    <div style={{ position: "relative", pointerEvents: "all" }}>
      <Sparkles active={invitation} color={sparkleColor} />
      <motion.button
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{
          opacity: 1,
          scale: currentScale,
          boxShadow: currentGlow,
        }}
        transition={{
          opacity:   { delay: enterDelay, type: "spring", stiffness: 260, damping: 22 },
          scale:     animating
            ? { duration: currentDuration, repeat: Infinity, ease: "easeInOut" }
            : { duration: 0.4, ease: "easeOut" },
          boxShadow: animating
            ? { duration: currentDuration, repeat: Infinity }
            : { duration: 0.4 },
        }}
        whileTap={{ scale: 0.92 }}
        onClick={onClick}
        aria-label={ariaLabel}
        style={{
          width: 64,
          height: 64,
          borderRadius: "50%",
          background,
          border: "none",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {icon}
      </motion.button>
    </div>
  );
}
