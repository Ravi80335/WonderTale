// components/story/InterruptionOverlay.tsx — Spec §6.2
//
// Full-screen overlay (wand tap): mascot in top half, choices pinned to bottom.
// Real mic amplitude bars at screen center in audio mode (amplitude from useAudioCapture).
// Background: semi-transparent blur so the story illustration shows through.

import { motion } from "framer-motion";
import { useState } from "react";
import LottiePlayer from "../LottiePlayer";
import mascotHandWaveUrl from "../../assets/lottie/mascot_hand_wave.lottie?url";
import mascotIdleUrl from "../../assets/lottie/mascot_idle.lottie?url";
import { useSession } from "../../context/SessionContext";

interface Choice {
  label: string;
  description: string;
  story_direction?: string;
}

interface Props {
  onDismiss: () => void;
  choices?: Choice[];
  onSelectChoice?: (choice: Choice) => void;
  /** Live mic amplitude 0–1 from useAudioCapture (passed by LivingStorybookScreen) */
  micAmplitude?: number;
}

// ── Audio bars ────────────────────────────────────────────────────────────────
// Pre-computed Gaussian envelope so centre bars react most to amplitude.

const BAR_COUNT = 17;
const BAR_ENVELOPE = Array.from({ length: BAR_COUNT }, (_, i) => {
  const dist = Math.abs(i - (BAR_COUNT - 1) / 2) / ((BAR_COUNT - 1) / 2);
  return Math.exp(-dist * dist * 2.2); // Gaussian: 1.0 at centre, ~0.11 at edges
});

function AudioBars({ amplitude }: { amplitude: number }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        height: 52,
      }}
    >
      {BAR_ENVELOPE.map((env, i) => {
        const level = amplitude * env;
        const minH = 4;
        const maxH = 44;
        const h = Math.max(minH, minH + level * (maxH - minH));
        return (
          <div
            key={i}
            style={{
              width: 3,
              height: h,
              borderRadius: 2,
              background: level > 0.05 ? "var(--wt-accent-gold)" : "var(--wt-accent-amber)",
              opacity: 0.35 + level * 0.65,
              transition: "height 70ms ease-out, background 70ms ease-out",
            }}
          />
        );
      })}
    </div>
  );
}

// ── Main overlay ──────────────────────────────────────────────────────────────

export default function InterruptionOverlay({
  onDismiss,
  choices,
  onSelectChoice,
  micAmplitude = 0,
}: Props) {
  const { sessionMode } = useSession();
  const [waveDone, setWaveDone] = useState(false);
  const isAudio = sessionMode === "audio";
  const hasChoices = !!(choices && choices.length > 0);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: "var(--wt-z-overlay)" as unknown as number,
        // Semi-transparent so the story illustration shows through
        background: "rgba(16, 8, 38, 0.15)",
        backdropFilter: "blur(10px)",
        WebkitBackdropFilter: "blur(10px)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      {/* ── Top half: mascot + title ─────────────────────────────────── */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          paddingTop: "calc(env(safe-area-inset-top) + 24px)",
          width: "100%",
        }}
      >
        {/* Mascot */}
        <motion.div
          initial={{ scale: 0.35, y: -20, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 22, delay: 0.05 }}
          style={{ position: "relative", flexShrink: 0 }}
        >
          {/* Radial golden glow */}
          <div
            style={{
              position: "absolute",
              inset: -32,
              borderRadius: "50%",
              background: "radial-gradient(circle, color-mix(in srgb, var(--wt-accent-gold) 26%, transparent) 0%, color-mix(in srgb, var(--wt-accent-gold) 6%, transparent) 52%, transparent 72%)",
              pointerEvents: "none",
            }}
          />
          <LottiePlayer
            src={waveDone ? mascotIdleUrl : mascotHandWaveUrl}
            loop={waveDone}
            autoplay
            onComplete={() => setWaveDone(true)}
            style={{ width: 150, height: 150, transform: "scaleX(-1)" }}
          />
        </motion.div>

        {/* Title */}
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18 }}
          style={{
            fontFamily: "var(--wt-font-display)",
            fontSize: 22,
            fontWeight: 700,
            color: "var(--wt-accent-gold)",
            textAlign: "center",
            textShadow: "var(--wt-glow-gold)",
            margin: "14px 0 0",
            padding: "0 28px",
          }}
        >
          {hasChoices ? "What happens next?" : "What's on your mind?"}
        </motion.p>
      </div>

      {/* ── Audio bars — absolute screen-centre, audio mode only ─────── */}
      {isAudio && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.25 }}
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            pointerEvents: "none",
          }}
        >
          <AudioBars amplitude={micAmplitude} />
        </motion.div>
      )}

      {/* ── Bottom: choices + dismiss ─────────────────────────────────── */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          width: "100%",
          paddingLeft: 20,
          paddingRight: 20,
          paddingBottom: "calc(env(safe-area-inset-bottom) + 32px)",
          gap: 0,
        }}
      >
        {/* Choice cards — horizontal grid */}
        {hasChoices && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28 }}
            style={{
              display: "flex",
              flexDirection: "row",
              gap: 12,
              width: "100%",
              maxWidth: 420,
            }}
          >
            {choices!.map((choice, i) => (
              <motion.button
                key={choice.label}
                initial={{ opacity: 0, y: 16, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  delay: 0.34 + i * 0.1,
                  type: "spring",
                  stiffness: 240,
                  damping: 22,
                }}
                whileHover={{ y: -3, scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => onSelectChoice?.(choice)}
                style={{
                  flex: 1,
                  padding: "18px 14px",
                  borderRadius: "var(--wt-radius-lg)",
                  background: "var(--wt-bg-glass)",
                  border: "1.5px solid var(--wt-accent-gold)",
                  backdropFilter: "blur(20px)",
                  WebkitBackdropFilter: "blur(20px)",
                  boxShadow: "var(--wt-glow-gold), inset 0 1px 0 rgba(255,255,255,0.1)",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 8,
                  textAlign: "center",
                }}
              >
                {/* Gold star accent */}
                <span style={{
                  fontSize: 18,
                  lineHeight: 1,
                  filter: "drop-shadow(0 0 6px var(--wt-accent-gold))",
                }}>✦</span>
                <span
                  style={{
                    fontFamily: "var(--wt-font-display)",
                    fontSize: 14,
                    fontWeight: 700,
                    color: "var(--wt-text-primary)",
                    lineHeight: 1.3,
                  }}
                >
                  {choice.label}
                </span>
                <span
                  style={{
                    fontFamily: "var(--wt-font-primary)",
                    fontSize: 11,
                    color: "var(--wt-text-secondary)",
                    lineHeight: 1.45,
                  }}
                >
                  {choice.description}
                </span>
              </motion.button>
            ))}
          </motion.div>
        )}

        {/* Continue story — intentionally subtle */}
        <motion.button
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          whileTap={{ opacity: 0.6 }}
          onClick={onDismiss}
          style={{
            marginTop: 18,
            padding: "8px 24px",
            borderRadius: "var(--wt-radius-full)",
            background: "transparent",
            border: "1px solid var(--wt-bg-glass)",
            color: "var(--wt-text-muted)",
            fontFamily: "var(--wt-font-primary)",
            fontSize: 13,
            fontWeight: 500,
            cursor: "pointer",
            letterSpacing: "0.025em",
          }}
        >
          Continue story →
        </motion.button>
      </div>
    </motion.div>
  );
}
