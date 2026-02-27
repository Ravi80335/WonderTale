// screens/story/LivingStorybookScreen.tsx — Spec §5.2 + §6 (Core Experience)
// Sub-components live in components/story/*
// Layer stack: z1 Illustration → z5 Particles → z10 TextPanel → z12 Progress → z20 Companion → z30 Controls → z40 Interruption → z50 Choice/Research

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import AmbientParticles from "../../components/AmbientParticles";
import CompanionPlaceholder from "../../components/CompanionPlaceholder";
import StreamingWord from "../../components/story/StreamingWord";
import MagicCursor from "../../components/story/MagicCursor";
import StoryCrystal from "../../components/story/StoryCrystal";
import ChoiceOverlay from "../../components/story/ChoiceOverlay";
import InterruptionOverlay from "../../components/story/InterruptionOverlay";
import ResearchOverlay from "../../components/story/ResearchOverlay";
import { useApp } from "../../context/AppContext";
import type { WordEmotion, AmbientScene } from "../../types";

// ── Magic Wand sparkle orbit ─────────────────────────────────────────────────

function WandSparkles({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {[0, 1, 2, 3].map((i) => (
        <motion.div
          key={i}
          animate={{ rotate: 360 }}
          transition={{ duration: 2 + i * 0.3, repeat: Infinity, ease: "linear", delay: i * 0.5 }}
          style={{ position: "absolute", inset: -8, display: "flex", alignItems: "flex-start", justifyContent: "center" }}
        >
          <motion.div
            animate={{ opacity: [0.6, 1, 0.6], scale: [0.8, 1.2, 0.8] }}
            transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.4 }}
            style={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: "var(--wt-accent-gold)",
              boxShadow: "0 0 8px rgba(255,209,102,0.9)",
              marginTop: -3,
            }}
          />
        </motion.div>
      ))}
    </div>
  );
}

// ── Types ─────────────────────────────────────────────────────────────────────

interface StoryWord {
  text: string;
  emotion: WordEmotion;
}

interface Props {
  topic: string;
  onStoryEnd: () => void;
}

// Demo words — replaced by real WS stream
const DEMO_WORDS: StoryWord[] = [
  { text: "The", emotion: null },
  { text: "brave", emotion: "action" },
  { text: "explorer", emotion: null },
  { text: "stepped", emotion: "action" },
  { text: "into", emotion: null },
  { text: "the", emotion: null },
  { text: "enchanted", emotion: "wonder" },
  { text: "forest.", emotion: null },
  { text: "It", emotion: null },
  { text: "was", emotion: null },
  { text: "truly", emotion: null },
  { text: "magical!", emotion: "happy" },
  { text: "Suddenly", emotion: null },
  { text: "—", emotion: null },
  { text: "CRACK!", emotion: "scary" },
  { text: "A", emotion: null },
  { text: "mighty", emotion: "loud" },
  { text: "sound", emotion: null },
  { text: "roared", emotion: "scary" },
  { text: "through", emotion: null },
  { text: "the", emotion: null },
  { text: "trees.", emotion: null },
];

// ── Main ──────────────────────────────────────────────────────────────────────

export default function LivingStorybookScreen({ topic, onStoryEnd }: Props) {
  void topic;
  const { currentIllustrationUrl, setStoryBookState } = useApp();

  const [displayedWords, setDisplayedWords] = useState<StoryWord[]>([]);
  const [isPaused, setIsPaused] = useState(false);
  const [showChoice, setShowChoice] = useState(false);
  const [showInterruption, setShowInterruption] = useState(false);
  const [showResearch, setShowResearch] = useState(false);
  const [storyDone, setStoryDone] = useState(false);
  const [showEndButton, setShowEndButton] = useState(false);
  // imageLoading = false on entry: StoryTransitionScreen already served as the
  // loading moment. This stays false until a real mid-story scene_change fires.
  const [imageLoading, setImageLoading] = useState(false);
  void setImageLoading;
  const [wandInvitation, setWandInvitation] = useState(false);

  const wordTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wordIndexRef = useRef(0);

  // Wand invitation every 30s
  useEffect(() => {
    if (isPaused || showInterruption || showChoice) return;
    const t = setInterval(() => {
      setWandInvitation(true);
      setTimeout(() => setWandInvitation(false), 5000);
    }, 30000);
    return () => clearInterval(t);
  }, [isPaused, showInterruption, showChoice]);

  // Word stream
  const streamNextWord = useCallback(() => {
    if (isPaused) return;
    if (wordIndexRef.current >= DEMO_WORDS.length) {
      // Story finished streaming — show end button after a short delay
      setStoryDone(true);
      return;
    }
    const word = DEMO_WORDS[wordIndexRef.current];
    setDisplayedWords((prev) => [...prev, word]);
    wordIndexRef.current++;
    const isPunctuation = word.text.endsWith(".") || word.text.endsWith("!") || word.text.endsWith("?");
    wordTimerRef.current = setTimeout(streamNextWord, isPunctuation ? 600 : 180);
  }, [isPaused]);

  // Show the end button 1.8s after streaming finishes (lets last word animate in)
  useEffect(() => {
    if (!storyDone) return;
    const t = setTimeout(() => setShowEndButton(true), 1800);
    return () => clearTimeout(t);
  }, [storyDone]);

  useEffect(() => {
    if (!isPaused) {
      wordTimerRef.current = setTimeout(streamNextWord, 800);
    }
    return () => {
      if (wordTimerRef.current) clearTimeout(wordTimerRef.current);
    };
  }, [isPaused, streamNextWord]);

  // (Crystal loading handled by real scene_change events, not a timer)

  const handlePause = () => {
    setIsPaused((p) => !p);
    setStoryBookState(isPaused ? "NARRATING" : "PAUSED");
  };

  const handleWand = () => {
    setWandInvitation(false);
    setIsPaused(true);
    setShowInterruption(true);
  };

  const handleDismissInterruption = () => {
    setShowInterruption(false);
    setIsPaused(false);
    setStoryBookState("NARRATING");
  };

  const ambientTheme: AmbientScene = "forest";
  const overlayActive = showInterruption || showChoice;
  const illustrationBrightness = overlayActive ? 0.65 : 1;

  return (
    <div style={{ position: "fixed", inset: 0, background: "var(--wt-bg-story)", overflow: "hidden" }}>
      {/* z-1: Full-bleed illustration */}
      <motion.div
        animate={{ filter: `brightness(${illustrationBrightness})` }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        style={{
          position: "absolute",
          inset: 0,
          zIndex: "var(--wt-z-illustration)" as unknown as number,
          background: currentIllustrationUrl
            ? `url(data:image/png;base64,${currentIllustrationUrl.replace(/^data:image\/\w+;base64,/, "")}) center/cover`
            : "var(--wt-gradient-dusk)",
        }}
      />

      {/* z-5: Ambient particles */}
      <AmbientParticles theme={ambientTheme} count={30} />

      {/* z-20: Companion Mini — 64px top-right */}
      <motion.div
        style={{
          position: "fixed",
          top: "calc(16px + env(safe-area-inset-top))",
          right: 16,
          zIndex: "var(--wt-z-companion)" as unknown as number,
        }}
        animate={{ scale: overlayActive ? 0 : 1, opacity: overlayActive ? 0 : 1 }}
        transition={{ duration: 0.2 }}
      >
        <CompanionPlaceholder state="story_idle" size={64} />
      </motion.div>

      {/* z-10: Story Text Panel — bottom 42vh */}
      <div
        style={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          height: "42vh",
          background: "linear-gradient(180deg, transparent 0%, rgba(13,13,26,0.85) 28%, rgba(13,13,26,0.92) 100%)",
          backdropFilter: "blur(3px)",
          WebkitBackdropFilter: "blur(3px)",
          zIndex: "var(--wt-z-text-panel)" as unknown as number,
          paddingTop: 48,
          paddingLeft: 24,
          paddingRight: 24,
          paddingBottom: "calc(88px + env(safe-area-inset-bottom))",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* z-12: Progress bar */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 3,
            background: "rgba(255,248,240,0.08)",
            zIndex: "var(--wt-z-progress)" as unknown as number,
          }}
        >
          <motion.div
            animate={{ width: `${Math.min(100, (wordIndexRef.current / DEMO_WORDS.length) * 100)}%` }}
            transition={{ duration: 0.5 }}
            style={{
              height: "100%",
              background: "linear-gradient(90deg, var(--wt-accent-amber), var(--wt-accent-gold))",
              boxShadow: "0 0 6px rgba(240,183,117,0.5)",
            }}
          />
        </div>

        {/* Story text */}
        <div
          className="story-text"
          style={{
            fontFamily: "var(--wt-font-primary)",
            fontSize: 20,
            lineHeight: 1.7,
            color: "var(--wt-text-primary)",
            maxWidth: 340,
            margin: "0 auto",
            flex: 1,
            overflowY: "auto",
            scrollbarWidth: "none",
          }}
        >
          {displayedWords.map((w, i) => (
            <StreamingWord key={i} text={w.text} emotion={w.emotion} index={i} />
          ))}
          <MagicCursor visible={!isPaused && !showInterruption} />
        </div>
      </div>

      {/* z-30: Controls */}
      <div
        style={{
          position: "fixed",
          bottom: "calc(20px + env(safe-area-inset-bottom))",
          left: 0,
          right: 0,
          zIndex: "var(--wt-z-controls)" as unknown as number,
          display: "flex",
          justifyContent: "space-between",
          padding: "0 20px",
          pointerEvents: "none",
        }}
      >
        {/* Pause button */}
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={handlePause}
          aria-label={isPaused ? "Resume story" : "Pause story"}
          style={{
            width: 56,
            height: 56,
            borderRadius: "50%",
            background: "rgba(26,31,58,0.9)",
            border: "1px solid rgba(255,248,240,0.12)",
            backdropFilter: "blur(8px)",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "all",
            boxShadow: "0 4px 16px rgba(0,0,0,0.4)",
          }}
        >
          {isPaused ? (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="var(--wt-text-primary)">
              <path d="M8 5v14l11-7z" />
            </svg>
          ) : (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="var(--wt-text-primary)">
              <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
            </svg>
          )}
        </motion.button>

        {/* Magic Wand */}
        <div style={{ position: "relative", pointerEvents: "all" }}>
          <WandSparkles active={wandInvitation} />
          <motion.button
            animate={{
              boxShadow: wandInvitation
                ? ["0 0 40px rgba(255,209,102,0.7)", "0 0 70px rgba(255,209,102,1)", "0 0 40px rgba(255,209,102,0.7)"]
                : ["var(--wt-glow-gold)", "var(--wt-glow-gold-active)", "var(--wt-glow-gold)"],
              scale: wandInvitation ? [1, 1.08, 1] : [1, 1.04, 1],
            }}
            transition={{ duration: wandInvitation ? 1.2 : 2, repeat: Infinity }}
            whileTap={{ scale: 0.92 }}
            onClick={handleWand}
            aria-label="Magic wand — interact with story"
            style={{
              width: 80,
              height: 80,
              borderRadius: "50%",
              background: "var(--wt-accent-gold)",
              border: "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="34" height="34" viewBox="0 0 24 24" fill="#1A1A2E">
              <path d="M7.5 5.6L5 7l1.4-2.5L5 2l2.5 1.4L10 2 8.6 4.5 10 7 7.5 5.6zm12 9.8L17 14l1.4 2.5L17 19l2.5-1.4L22 19l-1.4-2.5L22 14l-2.5 1.4zM22 2l-2.5 1.4L17 2l1.4 2.5L17 7l2.5-1.4L22 7l-1.4-2.5L22 2zm-7.63 5.29c-.39-.39-1.02-.39-1.41 0L1.29 18.96c-.39.39-.39 1.02 0 1.41l2.34 2.34c.39.39 1.02.39 1.41 0L16.7 11.05c.39-.39.39-1.02 0-1.41l-2.33-2.35zm-1.03 5.49l-2.12-2.12 2.44-2.44 2.12 2.12-2.44 2.44z" />
            </svg>
          </motion.button>
        </div>
      </div>

      {/* ── Story Complete button — appears after streaming finishes ── */}
      <AnimatePresence>
        {showEndButton && (
          <motion.div
            key="end-btn"
            initial={{ opacity: 0, y: 24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ type: "spring", stiffness: 220, damping: 22 }}
            style={{
              position: "fixed",
              bottom: "calc(100px + env(safe-area-inset-bottom))",
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 35,
            }}
          >
            <motion.button
              onClick={onStoryEnd}
              whileTap={{ scale: 0.93 }}
              animate={{
                boxShadow: ["0 0 18px rgba(255,209,102,0.45)", "0 0 36px rgba(255,209,102,0.75)", "0 0 18px rgba(255,209,102,0.45)"],
              }}
              transition={{ duration: 2.2, repeat: Infinity }}
              style={{
                padding: "12px 32px",
                borderRadius: "var(--wt-radius-full)",
                background: "var(--wt-accent-gold)",
                border: "none",
                cursor: "pointer",
                fontFamily: "var(--wt-font-display)",
                fontSize: 16,
                fontWeight: 700,
                color: "var(--wt-text-on-accent)",
                whiteSpace: "nowrap",
                letterSpacing: "0.02em",
              }}
            >
              Story Complete ✦
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* z-40: Interruption Overlay */}
      <AnimatePresence>{showInterruption && <InterruptionOverlay onDismiss={handleDismissInterruption} />}</AnimatePresence>

      {/* z-50: Choice Overlay */}
      <AnimatePresence>
        {showChoice && (
          <ChoiceOverlay
            choices={[
              { label: "Enter the cave", description: "A brave choice into darkness" },
              { label: "Climb the tree", description: "See the forest from above" },
            ]}
            onSelect={() => {
              setShowChoice(false);
              setIsPaused(false);
              setStoryBookState("NARRATING");
            }}
          />
        )}
      </AnimatePresence>

      {/* z-50: Research Overlay */}
      <AnimatePresence>
        {showResearch && (
          <ResearchOverlay
            fact="Blue whales are the largest animals on Earth — they can weigh up to 150 tons!"
            onDismiss={() => {
              setShowResearch(false);
              setIsPaused(false);
              setStoryBookState("NARRATING");
            }}
          />
        )}
      </AnimatePresence>

      {/* Crystalline loading state */}
      <AnimatePresence>{imageLoading && <StoryCrystal />}</AnimatePresence>

      {/* Dev overlay */}
      <div
        style={{
          position: "fixed",
          top: "calc(16px + env(safe-area-inset-top))",
          left: 16,
          zIndex: "var(--wt-z-system)" as unknown as number,
          display: "flex",
          flexDirection: "column",
          gap: 5,
        }}
      >
        {[
          {
            label: "Choice",
            action: () => {
              setShowChoice(true);
              setIsPaused(true);
            },
          },
          {
            label: "Research",
            action: () => {
              setShowResearch(true);
              setIsPaused(true);
            },
          },
          { label: "End", action: onStoryEnd },
        ].map(({ label, action }) => (
          <button
            key={label}
            onClick={action}
            style={{
              fontSize: 9,
              padding: "3px 7px",
              background: "rgba(26,31,58,0.8)",
              color: "var(--wt-text-muted)",
              border: "1px solid rgba(255,248,240,0.08)",
              borderRadius: 5,
              cursor: "pointer",
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
