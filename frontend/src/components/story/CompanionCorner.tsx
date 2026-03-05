// components/story/CompanionCorner.tsx
//
// Top-right companion mini (96px mascot) + hint bubble for the Discover panel quiz.
// Shown during the story screen, hidden when overlays (choice / interruption) are active.

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import LottiePlayer from "../LottiePlayer";
import mascotHandWaveUrl from "../../assets/lottie/mascot_hand_wave.lottie?url";
import mascotIdleUrl from "../../assets/lottie/mascot_idle.lottie?url";
import mascotInnocenceUrl from "../../assets/lottie/mascot_innocence.lottie?url";

interface Props {
  overlayActive: boolean;
  showDiscover: boolean;
  shouldShowCompanionBubble: boolean;
  activeDiscoverHint: string | null;
  activeDiscoverAnswer: string | null;
  companionHintLead: string;
  discoverIdleStage: "none" | "hint" | "reveal";
  handleCompanionTap: () => void;
  handleRevealAnswer: () => void;
  markDiscoverActivity: () => void;
}

export default function CompanionCorner({
  overlayActive,
  showDiscover,
  shouldShowCompanionBubble,
  activeDiscoverHint,
  activeDiscoverAnswer,
  companionHintLead,
  discoverIdleStage,
  handleCompanionTap,
  handleRevealAnswer,
  markDiscoverActivity,
}: Props) {
  // Wave / innocence animations are purely visual and don't need to escape this component.
  const [companionWaveDone, setCompanionWaveDone] = useState(true);
  const [companionInnocence, setCompanionInnocence] = useState(false);

  useEffect(() => {
    if (shouldShowCompanionBubble) {
      setCompanionWaveDone(false);
    } else {
      setCompanionWaveDone(true);
    }
  }, [shouldShowCompanionBubble]);

  return (
    <motion.div
      style={{
        position: "fixed",
        top: "calc(16px + env(safe-area-inset-top))",
        right: 16,
        zIndex: (showDiscover ? "var(--wt-z-system)" : "var(--wt-z-companion)") as unknown as number,
      }}
      animate={{ scale: overlayActive ? 0 : 1, opacity: overlayActive ? 0 : 1 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div style={{ position: "relative" }}>
        {/* Mascot button */}
        <motion.button
          whileTap={activeDiscoverHint ? { scale: 0.94 } : {}}
          onClick={handleCompanionTap}
          aria-label={activeDiscoverHint ? "Show quiz hint" : "Companion"}
          style={{ all: "unset", cursor: activeDiscoverHint ? "pointer" : "default", display: "block" }}
          type="button"
        >
          <LottiePlayer
            key={companionInnocence ? "innocence" : companionWaveDone ? "idle" : "hand-wave"}
            src={companionInnocence ? mascotInnocenceUrl : companionWaveDone ? mascotIdleUrl : mascotHandWaveUrl}
            loop={!companionInnocence && companionWaveDone}
            autoplay
            segment={companionInnocence ? [12, 192] : companionWaveDone ? [0, 108] : [0, 80]}
            onComplete={
              companionInnocence
                ? () => {
                    setCompanionInnocence(false);
                    setCompanionWaveDone(true);
                    markDiscoverActivity();
                  }
                : !companionWaveDone
                  ? () => setCompanionWaveDone(true)
                  : undefined
            }
            style={{ width: 96, height: 96, transform: "scaleX(-1)" }}
          />
        </motion.button>

        {/* Hint bubble */}
        <AnimatePresence>
          {shouldShowCompanionBubble && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              style={{
                position: "absolute",
                top: "calc(100% - 38px)",
                right: "calc(100% - 10px)",
                width: "min(248px, calc(100vw - 44px))",
                padding: "10px 12px",
                borderRadius: "var(--wt-radius-md)",
                border: "1px solid var(--wt-accent-amber)",
                background: "var(--wt-bg-glass)",
                backdropFilter: "blur(8px)",
                color: "var(--wt-text-primary)",
                fontFamily: "var(--wt-font-primary)",
                fontSize: 12,
                lineHeight: 1.45,
                boxShadow: "0 8px 24px rgba(0,0,0,0.24)",
                zIndex: 2,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Speech bubble tail */}
              <div
                style={{
                  position: "absolute",
                  top: 12,
                  right: -5,
                  width: 12,
                  height: 12,
                  background: "var(--wt-bg-glass)",
                  borderRight: "1px solid var(--wt-accent-amber)",
                  borderTop: "1px solid var(--wt-accent-amber)",
                  transform: "rotate(45deg)",
                }}
              />
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <p style={{ margin: 0 }}>💡 {companionHintLead}</p>
                <p style={{ margin: 0 }}>{activeDiscoverHint}</p>

                {/* Revealed answer (shown during innocence animation) */}
                {companionInnocence && activeDiscoverAnswer && (
                  <motion.p
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                    style={{ margin: 0, fontWeight: 600, color: "var(--wt-accent-gold)", fontSize: 13 }}
                  >
                    ✅ {activeDiscoverAnswer}
                  </motion.p>
                )}

                {/* Reveal button — appears after long idle */}
                {discoverIdleStage === "reveal" && !companionInnocence && (
                  <motion.button
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setCompanionInnocence(true);
                      handleRevealAnswer();
                    }}
                    style={{
                      alignSelf: "flex-end",
                      height: 30,
                      padding: "0 10px",
                      borderRadius: "var(--wt-radius-full)",
                      border: "1px solid rgba(139, 136, 152, 0.55)",
                      background: "transparent",
                      color: "var(--wt-text-secondary)",
                      fontFamily: "var(--wt-font-primary)",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Reveal answer
                  </motion.button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}
