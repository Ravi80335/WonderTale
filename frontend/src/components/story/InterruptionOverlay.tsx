// components/story/InterruptionOverlay.tsx — Spec §6.2
//
// Bottom-sheet interruption overlay (wand tap), matching Discover panel behavior.
// Real mic amplitude bars in audio mode (amplitude from useAudioCapture).
// Keeps existing visual tokens/background styling.

import { motion } from "framer-motion";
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
  promptText?: string;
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
  promptText,
  micAmplitude = 0,
}: Props) {
  const { sessionMode } = useSession();
  const isAudio = sessionMode === "audio";
  const hasChoices = !!(choices && choices.length > 0);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, pointerEvents: "none" }}
      transition={{ duration: 0.22 }}
      style={{
        position: "absolute",
        inset: 0,
        zIndex: "var(--wt-z-overlay)" as unknown as number,
        // background: "var(--wt-bg-overlay)",
        backdropFilter: "blur(3px)",
        WebkitBackdropFilter: "blur(3px)",
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "flex-end",
      }}
      onClick={onDismiss}
    >
      <motion.div
        initial={{ y: 28, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 24, opacity: 0 }}
        transition={{ type: "spring", damping: 24 }}
        style={{
          width: "100%",
          minHeight: "50vh",
          maxHeight: "72vh",
          display: "flex",
          flexDirection: "column",
          borderTopLeftRadius: "var(--wt-radius-lg)",
          borderTopRightRadius: "var(--wt-radius-lg)",
          background: "var(--wt-bg-secondary)",
          backdropFilter: "blur(12px)",
          borderTop: "1px solid var(--wt-accent-amber)",
          overflowY: "auto",
          scrollbarWidth: "none",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            padding: "12px 20px 20px",
            display: "flex",
            flexDirection: "column",
            gap: 16,
            minHeight: "100%",
            flex: 1,
            boxSizing: "border-box",
          }}
        >
          <div style={{ width: 54, height: 5, borderRadius: 999, margin: "0 auto", background: "var(--wt-text-muted)" }} />

          <p
            style={{
              fontFamily: "var(--wt-font-display)",
              fontSize: 18,
              fontWeight: 700,
              color: "var(--wt-accent-gold)",
              margin: 0,
              lineHeight: 1.2,
            }}
          >
            {hasChoices ? "What happens next?" : "What's on your mind?"}
          </p>

          {promptText && (
            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: "easeOut" }}
              style={{
                fontFamily: "var(--wt-font-primary)",
                fontSize: 14,
                lineHeight: 1.55,
                color: "var(--wt-text-secondary)",
                margin: 0,
                maxHeight: 96,
                overflowY: "auto",
                scrollbarWidth: "none",
              }}
            >
              {/* {promptText} */}
            </motion.p>
          )}

          {isAudio && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.15 }}
              style={{
                display: "flex",
                justifyContent: "center",
                width: "100%",
                pointerEvents: "none",
              }}
            >
              <AudioBars amplitude={micAmplitude} />
            </motion.div>
          )}

          <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 24 }}>
            {hasChoices && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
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
                      delay: 0.24 + i * 0.1,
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
                    <span
                      style={{
                        fontSize: 18,
                        lineHeight: 1,
                        filter: "drop-shadow(0 0 6px var(--wt-accent-gold))",
                      }}
                    >
                      ✦
                    </span>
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

            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.32 }}
              whileHover={{ scale: 1.01, y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={onDismiss}
              style={{
                width: "100%",
                height: 46,
                borderRadius: "var(--wt-radius-full)",
                background: "transparent",
                border: "1px solid rgba(139, 136, 152, 0.45)",
                color: "var(--wt-text-muted)",
                cursor: "pointer",
                fontFamily: "var(--wt-font-primary)",
                fontSize: 14,
                fontWeight: 600,
              }}
            >
              Back to story ✦
            </motion.button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
