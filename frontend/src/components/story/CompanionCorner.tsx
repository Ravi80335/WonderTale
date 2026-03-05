// components/story/CompanionCorner.tsx
//
// Top-right companion mini (96px mascot) + hint bubble for the Discover panel quiz.
// Shown during the story screen, hidden when overlays (choice / interruption) are active.

import { useState, useEffect, useRef } from "react";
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
  const [hintPulseId, setHintPulseId] = useState(0);
  const [viewport, setViewport] = useState({ width: 1280, height: 720 });
  const wasBubbleVisibleRef = useRef(false);

  useEffect(() => {
    if (shouldShowCompanionBubble) {
      setCompanionWaveDone(false);
    } else {
      setCompanionWaveDone(true);
    }
  }, [shouldShowCompanionBubble]);

  useEffect(() => {
    const wasVisible = wasBubbleVisibleRef.current;
    if (shouldShowCompanionBubble && !wasVisible) {
      setHintPulseId((prev) => prev + 1);
    }
    wasBubbleVisibleRef.current = shouldShowCompanionBubble;
  }, [shouldShowCompanionBubble]);

  useEffect(() => {
    const update = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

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
      <AnimatePresence>
        {shouldShowCompanionBubble && !overlayActive && (
          <motion.div
            key={`hint-trail-${hintPulseId}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{
              position: "fixed",
              inset: 0,
              pointerEvents: "none",
              zIndex: 70,
            }}
          >
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <motion.div
                key={`trail-dot-${hintPulseId}-${i}`}
                initial={{ x: -(viewport.width - 52) + i * 8, y: viewport.height - 52 - i * 5, scale: 0.45, opacity: 0 }}
                animate={{ x: -132 + i * 3, y: 96 - i * 2, scale: [0.45, 1, 0.8], opacity: [0, 0.95, 0] }}
                transition={{ duration: 1.35, delay: i * 0.09, ease: "easeOut" }}
                style={{
                  position: "fixed",
                  top: "calc(env(safe-area-inset-top) + 0px)",
                  right: 0,
                  width: 8 + (i % 3),
                  height: 8 + (i % 3),
                  borderRadius: "50%",
                  background: "radial-gradient(circle, rgba(255,245,180,0.98) 0%, rgba(251,186,15,0.72) 50%, rgba(251,186,15,0) 80%)",
                  filter: "drop-shadow(0 0 7px rgba(251,186,15,0.9))",
                }}
              />
            ))}
            <motion.div
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: [0, 0.9, 0], scale: [0.7, 1.05, 1.25] }}
              transition={{ duration: 0.9, delay: 1.02, ease: "easeOut" }}
              style={{
                position: "fixed",
                top: "calc(env(safe-area-inset-top) + 105px)",
                right: 112,
                width: 34,
                height: 34,
                borderRadius: "50%",
                border: "1px solid rgba(251,186,15,0.65)",
                boxShadow: "0 0 18px rgba(251,186,15,0.55)",
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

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
