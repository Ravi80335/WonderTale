// components/story/StoryControlsBar.tsx
// z30: Bottom controls row — Discover (left), Story Complete (center/right), Magic Wand (right)

import { motion, AnimatePresence } from 'framer-motion';
import StoryActionButton from './StoryActionButton';

interface Props {
  onDiscover: () => void;
  onWand: () => void;
  showEndButton: boolean;
  isReplayMode?: boolean;
  onStoryEnd: () => void;
  discoverInvitation?: boolean;
  wandInvitation: boolean;
  showDiscoverButton?: boolean;
  showWandButton?: boolean;
  endButtonPrimary?: boolean;
  /** Plus subscribers only — hide the wand button for Basic tier. Defaults to true. */
  canUseWand?: boolean;
}

export default function StoryControlsBar({
  onDiscover,
  onWand,
  showEndButton,
  isReplayMode = false,
  onStoryEnd,
  discoverInvitation = false,
  wandInvitation,
  showDiscoverButton = false,
  showWandButton = false,
  endButtonPrimary = false,
  canUseWand = true,
}: Props) {
  const showEnd = isReplayMode || showEndButton;
  const showWand = canUseWand && showWandButton;
  const placeEndOnRight = showEnd && !showWand;

  return (
    <div
      style={{
        position: "fixed",
        bottom: "calc(20px + env(safe-area-inset-bottom))",
        left: 0,
        right: 0,
        zIndex: "var(--wt-z-controls)" as unknown as number,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 20px",
        pointerEvents: "none",
      }}
    >
      {/* Left: Discover */}
      {showDiscoverButton ? (
        <StoryActionButton
          icon={
            <svg width="34" height="34" viewBox="0 0 24 24" fill="var(--wt-text-primary)" style={{ transform: "scaleX(-1)" }}>
              <path d="M21 5c-1.11-.35-2.33-.5-3.5-.5-1.95 0-4.05.4-5.5 1.5-1.45-1.1-3.55-1.5-5.5-1.5S2.45 4.9 1 6v14.65c0 .25.25.5.5.5.1 0 .15-.05.25-.05C3.1 20.45 5.05 20 6.5 20c1.95 0 4.05.4 5.5 1.5 1.35-.85 3.8-1.5 5.5-1.5 1.65 0 3.35.3 4.75 1.05.1.05.15.05.25.05.25 0 .5-.25.5-.5V6c-.6-.45-1.25-.75-2-1zm0 13.5c-1.1-.35-2.3-.5-3.5-.5-1.7 0-4.15.65-5.5 1.5V8c1.35-.85 3.8-1.5 5.5-1.5 1.2 0 2.4.15 3.5.5v11.5z" />
            </svg>
          }
          background="#862adc"
          glowRgb="134,42,220"
          sparkleColor="#BE8EEF"
          onClick={onDiscover}
          ariaLabel="Discover — fun fact about the story"
          invitation={discoverInvitation}
          idleDuration={2.6}
          activeDuration={1.2}
          enterDelay={0}
        />
      ) : (
        <div style={{ width: 64, height: 64, pointerEvents: "none" }} />
      )}

      {/* Center: Story Complete (appears after story ends) */}
      <AnimatePresence>
        {showEnd && !placeEndOnRight && (
          <motion.div
            key="end-btn"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ type: "spring", stiffness: 200, damping: 24 }}
            style={{ pointerEvents: "auto" }}
          >
            <motion.button
              onClick={onStoryEnd}
              whileHover={{ opacity: 0.85 }}
              whileTap={{ scale: 0.95, opacity: 1 }}
              style={{
                padding: "8px 22px",
                borderRadius: "var(--wt-radius-full)",
                background: endButtonPrimary ? "var(--wt-accent-gold)" : "rgba(255,248,240,0.07)",
                border: endButtonPrimary ? "none" : "1px solid rgba(255,248,240,0.18)",
                cursor: "pointer",
                fontFamily: "var(--wt-font-primary)",
                fontSize: 13,
                fontWeight: endButtonPrimary ? 700 : 500,
                color: endButtonPrimary ? "var(--wt-text-on-accent)" : "rgba(255,248,240,0.7)",
                whiteSpace: "nowrap",
                letterSpacing: "0.04em",
                boxShadow: endButtonPrimary ? "0 0 18px rgba(255,209,102,0.35)" : "none",
                backdropFilter: endButtonPrimary ? "none" : "blur(8px)",
                WebkitBackdropFilter: endButtonPrimary ? "none" : "blur(8px)",
              }}
            >
              Story Complete ✦
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Right: Magic Wand (or Story Complete when wand is gone) */}
      {showWand ? (
        <StoryActionButton
          icon={
            <svg width="34" height="34" viewBox="0 0 24 24" fill="#1A1A2E">
              <path d="M7.5 5.6L5 7l1.4-2.5L5 2l2.5 1.4L10 2 8.6 4.5 10 7 7.5 5.6zm12 9.8L17 14l1.4 2.5L17 19l2.5-1.4L22 19l-1.4-2.5L22 14l-2.5 1.4zM22 2l-2.5 1.4L17 2l1.4 2.5L17 7l2.5-1.4L22 7l-1.4-2.5L22 2zm-7.63 5.29c-.39-.39-1.02-.39-1.41 0L1.29 18.96c-.39.39-.39 1.02 0 1.41l2.34 2.34c.39.39 1.02.39 1.41 0L16.7 11.05c.39-.39.39-1.02 0-1.41l-2.33-2.35zm-1.03 5.49l-2.12-2.12 2.44-2.44 2.12 2.12-2.44 2.44z" />
            </svg>
          }
          background="var(--wt-accent-gold)"
          glowRgb="255,209,102"
          sparkleColor="#FFD166"
          onClick={onWand}
          ariaLabel="Magic wand — interact with story"
          invitation={wandInvitation}
          idleDuration={3}
        />
      ) : placeEndOnRight ? (
        <AnimatePresence>
          <motion.div
            key="end-btn-right"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ type: "spring", stiffness: 200, damping: 24 }}
            style={{ pointerEvents: "auto" }}
          >
            <motion.button
              onClick={onStoryEnd}
              whileHover={{ opacity: 0.92 }}
              whileTap={{ scale: 0.95, opacity: 1 }}
              style={{
                padding: "8px 22px",
                borderRadius: "var(--wt-radius-full)",
                background: endButtonPrimary ? "var(--wt-accent-gold)" : "rgba(255,248,240,0.07)",
                border: endButtonPrimary ? "none" : "1px solid rgba(255,248,240,0.18)",
                cursor: "pointer",
                fontFamily: "var(--wt-font-primary)",
                fontSize: 13,
                fontWeight: endButtonPrimary ? 700 : 500,
                color: endButtonPrimary ? "var(--wt-text-on-accent)" : "rgba(255,248,240,0.7)",
                whiteSpace: "nowrap",
                letterSpacing: "0.04em",
                boxShadow: endButtonPrimary ? "0 0 18px rgba(255,209,102,0.35)" : "none",
                backdropFilter: endButtonPrimary ? "none" : "blur(8px)",
                WebkitBackdropFilter: endButtonPrimary ? "none" : "blur(8px)",
              }}
            >
              Story Complete ✦
            </motion.button>
          </motion.div>
        </AnimatePresence>
      ) : (
        // Invisible spacer keeps Discover button left-aligned when wand is hidden
        <div style={{ width: 64, height: 64, pointerEvents: "none" }} />
      )}
    </div>
  );
}
