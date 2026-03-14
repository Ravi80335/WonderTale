// components/story/StoryTextPanel.tsx
// z10: Bottom story text panel — slide-based word typing
//
// One accessibility_text segment = one slide.
// Words are revealed one-by-one (typewriter effect).
// AnimatePresence handles the slide-to-slide transition.

import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef } from "react";
import StreamingWord from './StreamingWord';
import MagicCursor from './MagicCursor';
import type { WordEmotion } from "../../types";
import { useAuth } from "../../context/AuthContext";

interface Props {
  currentSlideText: string;
  slideIndex: number;
  totalSlides: number;
  typedCount: number;
  progressPct: number;
  isPaused: boolean;
  showInterruption: boolean;
  showChoice: boolean;
  canNavigateSegments?: boolean;
  canGoPrevSegment?: boolean;
  canGoNextSegment?: boolean;
  onPrevSegment?: () => void;
  onNextSegment?: () => void;
  disableWordAnimation?: boolean;
  onInteractionStart?: () => void;
  onInteractionEnd?: () => void;
  /** True while waiting for the first story segment — shows cursor in empty state */
  isEmptyWaiting?: boolean;
  /** Keep cursor visible even when text is fully typed (used during chapter-transition wait). */
  forceCursorVisible?: boolean;
}

const FACT_WORD_RE = /^(\d+([.,]\d+)?|three-quarters|half|percent|km|miles?|tons?|years?)$/i;
const LOUD_WORD_RE = /^([A-Z]{2,}|.*[!?]$)$/;

const EMOTION_WORDS: Record<Exclude<WordEmotion, null | 'emphasis' | 'quoted'>, Set<string>> = {
  scary: new Set(["shadow", "dark", "deeper", "gasped", "giant", "gigantic", "trench"]),
  happy: new Set(["joyful", "playful", "laughed", "smile", "whispered"]),
  whisper: new Set(["whispered", "gently", "quietly", "softly"]),
  loud: new Set(["boom", "poof", "wow"]),
  wonder: new Set(["magical", "magic", "fairy", "wonder", "shimmering", "iridescent", "glowing", "sparkles"]),
  fact: new Set(["ocean", "earth", "mariana", "trench", "mount", "everest", "bioluminescence", "blue", "whale"]),
  action: new Set(["jumped", "swam", "looked", "discovered", "floating", "glided", "twirled", "squirting"]),
};

function cleanWord(word: string): string {
  return word.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, "").toLowerCase();
}

type MarkType = 'emphasis' | 'quoted' | null;

function parseWordsWithMarkers(text: string): Array<{ word: string; markType: MarkType }> {
  const rawWords = text.split(/\s+/).filter(Boolean);
  const result: Array<{ word: string; markType: MarkType }> = [];
  let inStar = false;
  let inQuote = false;

  for (const raw of rawWords) {
    let w = raw;

    // Strip leading/trailing star markers
    const openStar = w.startsWith('*');
    if (openStar) w = w.replace(/^\*+/, '');
    const closeStar = w.endsWith('*');
    if (closeStar) w = w.replace(/\*+$/, '');
    const starActive = inStar || openStar;
    if (openStar) inStar = true;
    if (closeStar) inStar = false;

    // Strip leading/trailing double-quote markers
    const openQuote = w.startsWith('"');
    if (openQuote) w = w.replace(/^"/, '');
    const closeQuote = w.endsWith('"');
    if (closeQuote) w = w.replace(/"$/, '');
    const quoteActive = inQuote || openQuote;
    if (openQuote) inQuote = true;
    if (closeQuote) inQuote = false;

    const markType: MarkType = starActive ? 'emphasis' : quoteActive ? 'quoted' : null;
    if (w) result.push({ word: w, markType });
  }
  return result;
}

function inferEmotion(word: string, prevWord: string | null): WordEmotion {
  const cleaned = cleanWord(word);
  if (!cleaned) return null;

  if (FACT_WORD_RE.test(cleaned) || /\d/.test(cleaned)) return "fact";
  if (LOUD_WORD_RE.test(word) || EMOTION_WORDS.loud.has(cleaned)) return "loud";
  if (prevWord && EMOTION_WORDS.whisper.has(cleanWord(prevWord))) return "whisper";

  if (EMOTION_WORDS.wonder.has(cleaned)) return "wonder";
  if (EMOTION_WORDS.action.has(cleaned)) return "action";
  if (EMOTION_WORDS.fact.has(cleaned)) return "fact";
  if (EMOTION_WORDS.happy.has(cleaned)) return "happy";
  if (EMOTION_WORDS.scary.has(cleaned)) return "scary";
  if (EMOTION_WORDS.whisper.has(cleaned)) return "whisper";
  return null;
}

export default function StoryTextPanel({
  currentSlideText,
  slideIndex,
  totalSlides: _totalSlides,
  typedCount,
  progressPct,
  isPaused,
  showInterruption,
  showChoice,
  canNavigateSegments = false,
  canGoPrevSegment = false,
  canGoNextSegment = false,
  onPrevSegment,
  onNextSegment,
  disableWordAnimation = false,
  onInteractionStart,
  onInteractionEnd,
  isEmptyWaiting = false,
  forceCursorVisible = false,
}: Props) {
  const { profile } = useAuth();
  const textScrollRef = useRef<HTMLDivElement | null>(null);
  const parsedWords = parseWordsWithMarkers(currentSlideText);
  const visibleWords = parsedWords.slice(0, typedCount);
  const visibleWordsWithEmotion = visibleWords.map(({ word, markType }, i) => ({
    word,
    emotion: (markType ?? inferEmotion(word, i > 0 ? visibleWords[i - 1].word : null)) as WordEmotion,
  }));
  const isTyping = typedCount < parsedWords.length;
  const isWaiting = isEmptyWaiting && parsedWords.length === 0;
  const overlayOpen = showInterruption || showChoice;
  const showNavCarets = canNavigateSegments && !isTyping;

  // Reset to top when the slide changes (new story segment)
  useEffect(() => {
    if (!textScrollRef.current) return;
    textScrollRef.current.scrollTo({ top: 0, behavior: "auto" });
  }, [slideIndex]);

  // Follow the typing cursor — scroll to bottom so the latest word is visible
  useEffect(() => {
    if (!textScrollRef.current || !isTyping) return;
    textScrollRef.current.scrollTo({ top: textScrollRef.current.scrollHeight, behavior: "auto" });
  }, [typedCount, isTyping]);

  return (
    <div
      onMouseEnter={onInteractionStart}
      onMouseLeave={onInteractionEnd}
      onTouchStart={onInteractionStart}
      onTouchEnd={onInteractionEnd}
      onTouchCancel={onInteractionEnd}
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        background: !isWaiting || progressPct > 0 ? "linear-gradient(180deg, transparent 0%, rgba(15,5,35,0.88) 22%, rgba(15,5,35,0.97) 100%)" : "transparent",
        backdropFilter: "blur(3px)",
        WebkitBackdropFilter: "blur(3px)",
        zIndex: "var(--wt-z-text-panel)" as unknown as number,
        maxHeight: profile?.age < 8 ? "50vh" : "60vh",
        paddingTop: 0,
        paddingLeft: 8,
        paddingRight: 8,
        paddingBottom: "calc(88px + env(safe-area-inset-bottom))",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Slide text + navigation row */}
      <div
        style={{
          marginTop: "auto",
          display: "flex",
          alignItems: "center",
          gap: 8,
        }}
      >
        {/* Overall story progress bar */}
        {(!isWaiting || progressPct > 0) && (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 3,
              background: "rgba(255,248,240,0.08)",
              zIndex: 10,
            }}
          >
            <motion.div
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              style={{
                height: "100%",
                background: "linear-gradient(90deg, var(--wt-accent-amber), var(--wt-accent-gold))",
                boxShadow: "0 0 6px rgba(240,183,117,0.5)",
              }}
            />
          </div>
        )}

        <motion.button
          whileHover={showNavCarets && canGoPrevSegment ? { x: -3, scale: 1.08 } : {}}
          whileTap={showNavCarets && canGoPrevSegment ? { scale: 0.94 } : {}}
          onClick={onPrevSegment}
          disabled={!showNavCarets || !canGoPrevSegment}
          type="button"
          style={{
            width: 40,
            height: 196,
            border: "none",
            background: "transparent",
            color: "rgba(251,186,15,0.95)",
            cursor: showNavCarets && canGoPrevSegment ? "pointer" : "default",
            opacity: showNavCarets && canGoPrevSegment ? 0.35 : 0,
            filter: showNavCarets && canGoPrevSegment ? "drop-shadow(0 0 8px rgba(251,186,15,0.52)) drop-shadow(0 0 20px rgba(251,186,15,0.28))" : "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            scaleY: 2,
          }}
          aria-label="Previous story segment"
        >
          <svg width="26" height="178" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5 L8 12 L15 19" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </motion.button>

        <div style={{ flex: 1, minWidth: 0, position: "relative" }}>
          <div
            ref={textScrollRef}
            style={{
              display: "flex",
              justifyContent: "center",
              height: profile?.age < 8 ? "50vh" : "60vh",
              overflowY: "scroll",
              scrollbarWidth: "none",
              msOverflowStyle: "none",
              WebkitOverflowScrolling: "touch",
              WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 82%, rgba(0,0,0,0) 100%)",
              maskImage: "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 82%, rgba(0,0,0,0) 100%)",
            }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={slideIndex}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className="story-text"
                style={{
                  fontFamily: "var(--wt-font-primary)",
                  fontSize: 20,
                  lineHeight: 1.72,
                  color: "var(--wt-text-primary)",
                  width: "min(100%, 340px)",
                  // maxWidth: 340,
                  margin: "0 auto",
                  paddingTop: profile?.age < 8 ? 64 : 16,
                  paddingBottom: 0,
                  textAlign: "left",
                  whiteSpace: "normal",
                  overflowWrap: "normal",
                  wordBreak: "normal",
                  hyphens: "manual",
                }}
              >
                {visibleWordsWithEmotion.map(({ word, emotion }, i) => (
                  <span key={i}>
                    <StreamingWord text={word} emotion={emotion} index={i} instant={disableWordAnimation} />{" "}
                  </span>
                ))}
                <MagicCursor visible={!isWaiting && (forceCursorVisible || isTyping) && !isPaused && !overlayOpen} pulseBoost={false} />
                <div style={{ height: 140 }} />
              </motion.div>
            </AnimatePresence>
          </div>
          {(!isWaiting || progressPct > 0) && (
            <div
              style={{
                position: "absolute",
                bottom: 0,
                left: 0,
                right: 0,
                height: 140,
                background: "linear-gradient(0deg, rgba(15,5,35,0.97) 0%, rgba(15,5,35,0) 100%)",
                pointerEvents: "none",
              }}
            />
          )}
        </div>

        <motion.button
          whileHover={showNavCarets && canGoNextSegment ? { x: 3, scale: 1.08 } : {}}
          whileTap={showNavCarets && canGoNextSegment ? { scale: 0.94 } : {}}
          onClick={onNextSegment}
          disabled={!showNavCarets || !canGoNextSegment}
          type="button"
          style={{
            width: 40,
            height: 196,
            border: "none",
            background: "transparent",
            color: "rgba(251,186,15,0.95)",
            cursor: showNavCarets && canGoNextSegment ? "pointer" : "default",
            opacity: showNavCarets && canGoNextSegment ? 0.35 : 0,
            filter: showNavCarets && canGoNextSegment ? "drop-shadow(0 0 8px rgba(251,186,15,0.52)) drop-shadow(0 0 20px rgba(251,186,15,0.28))" : "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            scaleY: 2,
          }}
          aria-label="Next story segment"
        >
          <svg width="26" height="178" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 5 L16 12 L9 19" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </motion.button>
      </div>

      {isWaiting && (
        <div
          style={{
            position: "fixed",
            ...(progressPct > 0 ? { right: 70 } : { left: 70 }),
            bottom: 140,
            pointerEvents: "none",
            zIndex: 11,
          }}
        >
          <MagicCursor visible={true} pulseBoost={true} />
        </div>
      )}
    </div>
  );
}
