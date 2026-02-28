// screens/story/LivingStorybookScreen.tsx — Spec §5.2 + §6 (Core Experience)
// Layer stack: z1 Illustration → z5 Particles → z10 TextPanel → z12 Progress
//              → z20 Companion → z30 Controls → z40 Interruption → z50 Choice/Discover
//
// Story text is displayed as slides: one accessibility_text segment per slide,
// words typed one-by-one at 120 ms/word, then auto-advance to the next slide.
// Transcription messages are NOT displayed — they duplicate accessibility_text
// and are only routed to the Discover panel for the "WonderTale Said" section.

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import AmbientParticles from "../../components/AmbientParticles";
import CompanionPlaceholder from "../../components/CompanionPlaceholder";
import ChoiceOverlay from "../../components/story/ChoiceOverlay";
import InterruptionOverlay from "../../components/story/InterruptionOverlay";
import StoryCrystal from "../../components/story/StoryCrystal";
import StoryIllustrationLayer from "../../components/story/StoryIllustrationLayer";
import StoryTextPanel from "../../components/story/StoryTextPanel";
import StoryControlsBar from "../../components/story/StoryControlsBar";
import DiscoverPanel from "../../components/story/DiscoverPanel";
import { useApp } from "../../context/AppContext";
import { useSession } from "../../context/SessionContext";
import { useAudioCapture } from "../../hooks/useAudioCapture";
import type { AmbientScene, WsServerMessage } from "../../types";

// How many words to advance per tick, and how many ms between ticks
const WORD_INTERVAL_MS = 120;
// Pause between a slide finishing and the next slide starting (ms)
const SLIDE_ADVANCE_DELAY_MS = 1800;

interface Props {
  topic: string;
  onStoryEnd: (wasReplay?: boolean) => void;
}

export default function LivingStorybookScreen({ onStoryEnd }: Props) {
  const {
    currentIllustrationUrl,
    setStoryBookState,
    currentResearchFact,
    setCurrentResearchFact,
    storySegments,
    setStorySegments,
    storyChoices,
    setStoryChoices,
    quizQuestions,
    setQuizQuestions,
    isReplaySession,
  } = useApp();

  const { isConnected, sessionMode, sendText, sendAudio, stopAudio, setMessageHandler } = useSession();

  // ── Slide state ──────────────────────────────────────────────────────────────
  // Each accessibility_text message becomes one slide. If `storySegments` is already
  // populated (e.g. from the Replay feature fetching a completed story), use it.

  const [slides, setSlides] = useState<string[]>(storySegments.length > 0 ? storySegments : []);
  const [currentSlideIdx, setCurrentSlideIdx] = useState(0);
  const [typedCount, setTypedCount] = useState(storySegments.length > 0 ? storySegments[0].split(/\s+/).filter(Boolean).length : 0); // Words typed

  // Ref mirrors
  const slidesRef = useRef<string[]>(storySegments.length > 0 ? storySegments : []);
  const currentSlideIdxRef = useRef(0);

  // Ref to track if we've received everything. If we started with segments, we assume we have content.
  const hasContentRef = useRef(storySegments.length > 0);

  // ── Other UI state ────────────────────────────────────────────────────────────

  const [isPaused, setIsPaused] = useState(false);
  const [showChoice, setShowChoice] = useState(false);
  const [showInterruption, setShowInterruption] = useState(false);
  const [showDiscover, setShowDiscover] = useState(false);

  // If we came from a replay, the context explicitly marks it as isReplaySession.
  const isReplay = isReplaySession;
  const [storyDone, setStoryDone] = useState(isReplay);
  const [showEndButton, setShowEndButton] = useState(isReplay);

  // Only show image loading if we aren't already initialized with an illustration and we aren't replaying
  const [imageLoading, setImageLoading] = useState(!isReplay && !currentIllustrationUrl);
  const [wandInvitation, setWandInvitation] = useState(false);
  // Accumulates WonderTale's conversational turns for the Discover panel
  const [transcriptions, setTranscriptions] = useState<string[]>([]);

  const isPausedRef = useRef(false);
  isPausedRef.current = isPaused;
  const currentTranscriptionRef = useRef("");

  // Keep local slide state in sync when replay data is hydrated after mount (e.g. browser refresh on /story/:id).
  // Without this, slides initialized as [] can remain empty even after AppContext gets hydrated.
  useEffect(() => {
    if (!isReplay || storySegments.length === 0) return;

    slidesRef.current = storySegments;
    hasContentRef.current = true;
    setSlides(storySegments);
    setStoryBookState("NARRATING");
    setImageLoading(false);

    const lastIdx = storySegments.length - 1;
    const lastWords = storySegments[lastIdx].split(/\s+/).filter(Boolean).length;
    currentSlideIdxRef.current = lastIdx;
    setCurrentSlideIdx(lastIdx);
    setTypedCount(lastWords);
    setStoryDone(true);
    setShowEndButton(true);
  }, [isReplay, storySegments, setStoryBookState]);

  // Refresh/deep-link replay can hydrate illustration/text without WS events.
  // Ensure the crystal loader does not remain stuck waiting for tool_result/illustration messages.
  useEffect(() => {
    if (isReplay && (storySegments.length > 0 || !!currentIllustrationUrl)) {
      setImageLoading(false);
    }
  }, [isReplay, storySegments.length, currentIllustrationUrl]);

  const { startCapture, stopCapture } = useAudioCapture();

  // ── WebSocket message handler ────────────────────────────────────────────────

  const handleMessage = useCallback(
    (msg: WsServerMessage) => {
      switch (msg.type) {
        case "thinking":
        case "tool_call":
          setImageLoading(true);
          setStoryBookState("IMAGE_LOADING");
          break;

        case "tool_result":
          setImageLoading(false);
          break;

        case "transcription": {
          // Accumulate WonderTale's conversational turns for the Discover panel.
          // The main story text comes via accessibility_text (structured side-channel).
          // Transcription is NOT shown in the main panel — it duplicates accessibility_text.
          const text = msg.text?.trim();
          if (!text) break;
          currentTranscriptionRef.current += (currentTranscriptionRef.current ? " " : "") + text;
          break;
        }

        case "turn_complete":
          // Flush the accumulated conversational turn into the Discover list
          if (currentTranscriptionRef.current) {
            const captured = currentTranscriptionRef.current;
            currentTranscriptionRef.current = "";
            setTranscriptions((prev) => [...prev, captured]);
          }
          // storyDone is triggered by the slide auto-advance effect, not here.
          break;

        case "interrupted":
          stopAudio();
          setStoryBookState("NARRATING");
          break;

        case "illustration":
          // SessionContext already updates currentIllustrationUrl in AppContext
          setImageLoading(false);
          break;

        case "accessibility_text": {
          // Each segment becomes a new slide. Words are typed in the interval below.
          const text = msg.text ?? "";
          if (!text) break;
          slidesRef.current = [...slidesRef.current, text];
          setSlides((prev) => [...prev, text]);
          hasContentRef.current = true;
          setStoryBookState("NARRATING");
          setImageLoading(false);
          // Accumulate all segments for the Discover panel
          setStorySegments((prev) => [...prev, text]);
          // First segment also seeds the quick research fact
          if (!currentResearchFact) {
            setCurrentResearchFact(text);
          }
          break;
        }

        case "story_choices":
          // Store AI choices — they surface through the Wand overlay, not automatically
          setStoryChoices(msg.choices);
          break;

        case "quiz_data":
          // Store quiz questions for the Discover panel (no overlay)
          setQuizQuestions(msg.questions);
          break;

        case "error":
          console.error("[WonderTale WS Error]", msg.message);
          setImageLoading(false);
          break;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stopAudio, setStoryBookState, setCurrentResearchFact, setStorySegments, setStoryChoices, setQuizQuestions, currentResearchFact],
  );

  // ── Register message handler — flush buffered events from transition screen ──

  useEffect(() => {
    setMessageHandler(handleMessage);
    return () => setMessageHandler(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleMessage]);

  // ── Microphone for barge-in ──────────────────────────────────────────────────

  useEffect(() => {
    if (!isConnected || sessionMode !== "audio") return;
    let active = true;
    startCapture((chunk) => {
      if (active) sendAudio(chunk);
    }).catch(() => {
      // Microphone unavailable — story continues in listen-only mode
    });
    return () => {
      active = false;
      stopCapture();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected, sessionMode]);

  // ── Cleanup on unmount ───────────────────────────────────────────────────────

  useEffect(() => {
    return () => {
      stopCapture();
      setMessageHandler(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Word typing — advance typedCount at 120 ms/word ──────────────────────────

  useEffect(() => {
    const timer = setInterval(() => {
      if (isPausedRef.current) return;
      const slideWords = slidesRef.current[currentSlideIdxRef.current]?.split(/\s+/).filter(Boolean) ?? [];
      setTypedCount((prev) => (prev < slideWords.length ? prev + 1 : prev));
    }, WORD_INTERVAL_MS);
    return () => clearInterval(timer);
  }, []);

  // ── Slide auto-advance — fires when all words of the current slide are typed ──

  useEffect(() => {
    if (isPaused) return;
    const slideWords = slides[currentSlideIdx]?.split(/\s+/).filter(Boolean) ?? [];
    if (slideWords.length === 0 || typedCount < slideWords.length) return;

    const nextIdx = currentSlideIdx + 1;
    if (nextIdx < slides.length) {
      // More slides queued — advance after a breath pause
      const t = setTimeout(() => {
        currentSlideIdxRef.current = nextIdx;
        setCurrentSlideIdx(nextIdx);
        setTypedCount(0);
      }, SLIDE_ADVANCE_DELAY_MS);
      return () => clearTimeout(t);
    } else if (hasContentRef.current) {
      // Last slide finished — mark story as done
      setStoryDone(true);
    }
  }, [typedCount, slides, currentSlideIdx, isPaused]);

  // ── Show end button after storyDone ─────────────────────────────────────────

  useEffect(() => {
    if (!storyDone) return;
    const t = setTimeout(() => setShowEndButton(true), 1800);
    return () => clearTimeout(t);
  }, [storyDone]);

  // ── Wand invitation every 30s ────────────────────────────────────────────────

  useEffect(() => {
    if (isPaused || showInterruption || showChoice) return;
    const t = setInterval(() => {
      setWandInvitation(true);
      setTimeout(() => setWandInvitation(false), 5000);
    }, 30000);
    return () => clearInterval(t);
  }, [isPaused, showInterruption, showChoice]);

  // ── Handlers ─────────────────────────────────────────────────────────────────

  const handleWand = () => {
    setWandInvitation(false);
    setIsPaused(true);
    setShowInterruption(true);
    setStoryBookState("INTERRUPTION");
  };

  const handleDismissInterruption = () => {
    setShowInterruption(false);
    setIsPaused(false);
    setStoryBookState("NARRATING");
    sendText("Continue the story");
  };

  const handleSelectChoice = useCallback(
    (choice: { label: string; description: string }) => {
      setIsPaused(false);
      setShowInterruption(false);
      setShowChoice(false);
      setStoryBookState("NARRATING");
      // Reset slide state for the new story branch
      slidesRef.current = [];
      currentSlideIdxRef.current = 0;
      setSlides([]);
      setCurrentSlideIdx(0);
      setTypedCount(0);
      hasContentRef.current = false;
      setStoryDone(false);
      setShowEndButton(false);
      // Clear Discover data — new branch will deliver new segments + quiz
      setStorySegments([]);
      setStoryChoices(null);
      setQuizQuestions(null);
      setCurrentResearchFact(null);
      setTranscriptions([]);
      currentTranscriptionRef.current = "";
      sendText(choice.label);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sendText, setStoryBookState, setStorySegments, setStoryChoices, setQuizQuestions, setCurrentResearchFact],
  );

  // ── Derived ──────────────────────────────────────────────────────────────────

  const ambientTheme: AmbientScene = "forest";
  const overlayActive = showInterruption || showChoice;

  // Smooth progress across all slides + within the current slide
  const slideWords = slides[currentSlideIdx]?.split(/\s+/).filter(Boolean) ?? [];
  const progressPct = slides.length > 0 ? Math.min(100, ((currentSlideIdx + typedCount / Math.max(slideWords.length, 1)) / slides.length) * 100) : 0;

  // Real AI choices when available, generic fallbacks otherwise
  const activeChoices = storyChoices ?? [
    { label: "Something surprising", description: "Take the story somewhere unexpected" },
    { label: "A quiet moment", description: "Slow down and explore the world" },
  ];

  return (
    <div style={{ position: "fixed", inset: 0, background: "var(--wt-bg-story)", overflow: "hidden" }}>
      {/* z1: Full-bleed illustration */}
      <StoryIllustrationLayer illustrationUrl={currentIllustrationUrl} dimmed={overlayActive} />

      {/* z5: Ambient particles */}
      <AmbientParticles theme={ambientTheme} count={30} />

      {/* z20: Companion Mini — 64px top-right, hides during overlays */}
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

      {/* z10: Story Text Panel — slide-based word typing */}
      <StoryTextPanel
        currentSlideText={slides[currentSlideIdx] ?? ""}
        slideIndex={currentSlideIdx}
        totalSlides={slides.length}
        typedCount={typedCount}
        progressPct={progressPct}
        isPaused={isPaused}
        showInterruption={showInterruption}
        showChoice={showChoice}
      />

      {/* z30: Controls — Discover | Story Complete | Wand */}
      <StoryControlsBar
        onDiscover={() => {
          setShowDiscover(true);
          setIsPaused(true);
          setStoryBookState("RESEARCH");
        }}
        onWand={handleWand}
        showEndButton={showEndButton}
        onStoryEnd={() => onStoryEnd(isReplay)}
        wandInvitation={wandInvitation}
      />

      {/* z50: Discover Panel — story recap + real facts + interactive quiz */}
      <AnimatePresence>
        {showDiscover && (
          <DiscoverPanel
            storySegments={storySegments}
            researchFact={currentResearchFact}
            quizQuestions={quizQuestions}
            transcriptions={transcriptions}
            onDismiss={() => {
              setShowDiscover(false);
              setIsPaused(false);
              setStoryBookState("NARRATING");
            }}
          />
        )}
      </AnimatePresence>

      {/* z50: Choice Overlay — AI story branch cards */}
      <AnimatePresence>{showChoice && <ChoiceOverlay choices={activeChoices} onSelect={(idx) => handleSelectChoice(activeChoices[idx])} />}</AnimatePresence>

      {/* z40: Interruption Overlay — wand tap, voice + choice cards */}
      <AnimatePresence>
        {showInterruption && <InterruptionOverlay onDismiss={handleDismissInterruption} choices={activeChoices} onSelectChoice={handleSelectChoice} />}
      </AnimatePresence>

      {/* Crystalline loading indicator */}
      <AnimatePresence>{imageLoading && <StoryCrystal />}</AnimatePresence>
    </div>
  );
}
