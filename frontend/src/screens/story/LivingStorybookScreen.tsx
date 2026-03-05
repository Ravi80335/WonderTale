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
import { useSwipeable } from "react-swipeable";
import AmbientParticles from "../../components/AmbientParticles";
import LottiePlayer from "../../components/LottiePlayer";
import ChoiceOverlay from "../../components/story/ChoiceOverlay";
import InterruptionOverlay from "../../components/story/InterruptionOverlay";
import StoryCrystal from "../../components/story/StoryCrystal";
import StoryIllustrationLayer from "../../components/story/StoryIllustrationLayer";
import StoryTextPanel from "../../components/story/StoryTextPanel";
import StoryControlsBar from "../../components/story/StoryControlsBar";
import DiscoverPanel from "../../components/story/DiscoverPanel";
import { useApp } from "../../context/AppContext";
import { useSession } from "../../context/SessionContext";
import { useSubscription } from "../../context/SubscriptionContext";
import { useAudioCapture } from "../../hooks/useAudioCapture";
import type { AmbientScene, WsServerMessage } from "../../types";
import type { SubscriptionInfo } from "../../types/subscription";
import mascotHandWaveUrl from "../../assets/lottie/mascot_hand_wave.lottie?url";
import mascotIdleUrl from "../../assets/lottie/mascot_idle.lottie?url";
import mascotInnocenceUrl from "../../assets/lottie/mascot_innocence.lottie?url";

// How many words to advance per tick, and how many ms between ticks
const WORD_INTERVAL_MS = 120;
// Pause between a slide finishing and the next slide starting (ms)
const SLIDE_ADVANCE_DELAY_MS = 1800;
const REPLAY_SLIDE_ADVANCE_DELAY_MS = 4200;
const DISCOVER_IDLE_HINT_MS = 9000;
const DISCOVER_IDLE_REVEAL_MS = 18000;
const COMPANION_HINT_LEADS = ["Here is a hint:", "Try this clue:", "A little nudge:", "This might help:", "Look closely at this:"];

interface ChapterData {
  startSlideIdx: number;
  illustrationUrl: string | null;
}

interface Props {
  topic: string;
  onStoryEnd: (wasReplay?: boolean) => void;
}

export default function LivingStorybookScreen({ onStoryEnd }: Props) {
  const {
    currentIllustrationUrl,
    setCurrentIllustrationUrl,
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
    setIsReplaySession,
    activeStoryRouteId,
    currentStoryTopic,
    storyIllustrations,
    storyChapters,
  } = useApp();

  const { isConnected, sessionMode, sendText, sendAudio, stopAudio, setMessageHandler, startSession, sendResumeContext, isThinking, isAgentSpeaking } = useSession();
  const { subscription, handleSubscriptionUpdate } = useSubscription();

  // Wand (story branching) is a Plus-only feature. When subscription is null
  // (DB unavailable or still loading) we default to true — permissive fallback.
  const canUseWand = subscription?.audio_mode_allowed !== false;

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
  const [discoverQuestionIdx, setDiscoverQuestionIdx] = useState(0);
  const [showCompanionHint, setShowCompanionHint] = useState(false);
  const [discoverIdleStage, setDiscoverIdleStage] = useState<"none" | "hint" | "reveal">("none");
  const [revealAnswerSignal, setRevealAnswerSignal] = useState(0);
  const [companionHintLead, setCompanionHintLead] = useState(COMPANION_HINT_LEADS[0]);
  const [isDiscoverQuestionAnswered, setIsDiscoverQuestionAnswered] = useState(false);
  // ── Chapter tracking — slides accumulate across continuations ─────────────
  // Each chapter records where it starts in the flat `slides` array plus its
  // illustration URL so swiping on the image can jump to the right chapter.
  // For replay, rebuild chapters from the persisted illustrations array:
  // non-empty entries mark chapter boundaries (their array index = startSlideIdx).
  const _initialChapters = ((): ChapterData[] => {
    if (isReplaySession) {
      // Prefer explicit chapter boundaries stored in DB (new stories post-migration)
      if (storyChapters.length > 0 && storyIllustrations.length > 0) {
        return storyChapters.map((ch) => ({
          startSlideIdx: ch.startSegmentIndex,
          illustrationUrl: storyIllustrations[ch.startSegmentIndex] || null,
        }));
      }
      // Fallback: infer chapter starts from illustration positions (legacy stories)
      if (storyIllustrations.length > 0) {
        const result: ChapterData[] = [];
        storyIllustrations.forEach((url, i) => {
          if (url) result.push({ startSlideIdx: i, illustrationUrl: url });
        });
        if (result.length > 0) return result;
      }
    }
    return [{ startSlideIdx: 0, illustrationUrl: null }];
  })();
  const [chapters, setChapters] = useState<ChapterData[]>(_initialChapters);
  const chaptersRef = useRef<ChapterData[]>(_initialChapters);
  const [currentChapterIdx, setCurrentChapterIdx] = useState(0);
  const currentChapterIdxRef = useRef(0);
  // Saves the active slide position when the user browses a previous chapter so
  // swiping back to the latest chapter restores where they were.
  // In replay mode, pre-seed with the last chapter's starting slide so the first
  // swipe to the latest chapter shows its beginning rather than slide 0.
  const savedLatestSlideIdxRef = useRef(_initialChapters.length > 1 ? _initialChapters[_initialChapters.length - 1].startSlideIdx : 0);
  const [isStoryPanelInteracting, setIsStoryPanelInteracting] = useState(false);
  // Ref that always mirrors quizQuestions — avoids stale closure in the WS message handler
  const quizQuestionsRef = useRef(quizQuestions);
  useEffect(() => {
    quizQuestionsRef.current = quizQuestions;
  }, [quizQuestions]);
  const [isReplayAutoAdvancePaused, setIsReplayAutoAdvancePaused] = useState(false);
  const [companionWaveDone, setCompanionWaveDone] = useState(true);
  const [companionInnocence, setCompanionInnocence] = useState(false);

  // If we came from a replay, the context explicitly marks it as isReplaySession.
  const isReplay = isReplaySession;
  // Remember if we started as a replay so we can route back to the library when the story finishes,
  // even after isReplaySession becomes false during a continuation.
  const startedAsReplayRef = useRef(isReplaySession);
  const [storyDone, setStoryDone] = useState(false);
  const [showEndButton, setShowEndButton] = useState(false);

  // Only show image loading if we aren't already initialized with an illustration and we aren't replaying
  const [_imageLoading, setImageLoading] = useState(!isReplay && !currentIllustrationUrl);
  const [wandInvitation, setWandInvitation] = useState(false);
  // Accumulates WonderTale's conversational turns for the Discover panel
  const [transcriptions, setTranscriptions] = useState<string[]>([]);

  const isPausedRef = useRef(false);
  isPausedRef.current = isPaused;
  const currentTranscriptionRef = useRef("");
  const companionHintTimeoutRef = useRef<number | null>(null);
  const discoverLastActivityRef = useRef<number>(Date.now());
  const wasShowingCompanionBubbleRef = useRef(false);

  // Keep local slide state in sync when replay data is hydrated after mount (e.g. browser refresh on /story/:id).
  // Without this, slides initialized as [] can remain empty even after AppContext gets hydrated.
  const hasHydratedReplayRef = useRef(false);

  // Keep local slide state in sync when replay data is hydrated after mount (e.g. browser refresh on /story/:id).
  // Without this, slides initialized as [] can remain empty even after AppContext gets hydrated.
  useEffect(() => {
    if (!isReplay || storySegments.length === 0 || hasHydratedReplayRef.current) return;

    // During page refresh, storySegments is set before storyChapters/storyIllustrations are populated
    // by useRouteScreenSync. Wait until they have values to avoid hydrating empty chapters.
    // If a story truly has no illustrations, this might loop forever, but WonderTale stories always
    // have at least a thumbnail, so storyIllustrations will have at least 1 item.
    if (storyIllustrations.length === 0) return;

    hasHydratedReplayRef.current = true;
    slidesRef.current = storySegments;
    setSlides(storySegments);
    setStoryBookState("NARRATING");
    setImageLoading(false);

    // Rebuild chapters from hydrated replay data
    let newChapters: ChapterData[] = [{ startSlideIdx: 0, illustrationUrl: null }];
    if (storyChapters.length > 0 && storyIllustrations.length > 0) {
      newChapters = storyChapters.map((ch) => ({
        startSlideIdx: ch.startSegmentIndex,
        illustrationUrl: storyIllustrations[ch.startSegmentIndex] || null,
      }));
    } else if (storyIllustrations.length > 0) {
      const result: ChapterData[] = [];
      storyIllustrations.forEach((url, i) => {
        if (url) result.push({ startSlideIdx: i, illustrationUrl: url });
      });
      if (result.length > 0) newChapters = result;
    }

    chaptersRef.current = newChapters;
    setChapters(newChapters);
    currentChapterIdxRef.current = 0;
    setCurrentChapterIdx(0);

    const firstWords = storySegments[0].split(/\s+/).filter(Boolean).length;
    currentSlideIdxRef.current = 0;
    setCurrentSlideIdx(0);
    // Initialize savedLatestSlideIdxRef to the start of the latest chapter so
    // that swiping forward lands at the chapter's first segment, not slide 0
    // (default) or the very last slide.
    savedLatestSlideIdxRef.current = newChapters[newChapters.length - 1].startSlideIdx;
    setTypedCount(firstWords);
    setStoryDone(false);
    setShowEndButton(false);
    setIsReplayAutoAdvancePaused(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReplay, storySegments, storyChapters, storyIllustrations]);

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

        case "illustration": {
          // SessionContext already updates currentIllustrationUrl in AppContext.
          // Also store the URL in the most recently started chapter so swipe
          // navigation can restore the right image when the user browses back.
          const ilUrl = msg.url ?? (msg.data ? msg.data : null);
          if (ilUrl) {
            setChapters((prev) => {
              const updated = [...prev];
              const idx = updated.length - 1; // latest chapter
              updated[idx] = { ...updated[idx], illustrationUrl: ilUrl };
              chaptersRef.current = updated;
              return updated;
            });
          }
          setImageLoading(false);
          break;
        }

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
          // Append new questions from each chapter — use ref to avoid stale closure
          setQuizQuestions(quizQuestionsRef.current ? [...quizQuestionsRef.current, ...msg.questions] : msg.questions);
          break;

        case "subscription_info":
          handleSubscriptionUpdate(msg as unknown as SubscriptionInfo);
          break;

        case "subscription_expired":
          // Story session is still alive; UI can surface an upgrade prompt
          console.warn("[WonderTale] Subscription expired during session");
          break;

        case "limit_reached":
          console.warn("[WonderTale] Limit reached:", msg.limit_type, msg.message);
          setImageLoading(false);
          break;

        case "error":
          console.error("[WonderTale WS Error]", msg.message);
          setImageLoading(false);
          break;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stopAudio, setStoryBookState, setCurrentResearchFact, setStorySegments, setStoryChoices, setQuizQuestions, currentResearchFact, handleSubscriptionUpdate],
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
    // bypassVAD: send continuous audio so the Gemini Live BIDI session stays alive
    // during and after story narration (child is quiet while listening).
    // Without this, client-side VAD drops all silence frames → server receives nothing
    // → session becomes unresponsive once the narration turn completes.
    // Echo cancellation suppresses the story playback from re-entering the mic.
    startCapture((chunk) => {
      if (active) sendAudio(chunk);
    }, { bypassVAD: true }).catch(() => {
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
      if (companionHintTimeoutRef.current !== null) {
        window.clearTimeout(companionHintTimeoutRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!showDiscover || !quizQuestions || quizQuestions.length === 0 || isDiscoverQuestionAnswered) {
      setDiscoverIdleStage("none");
      setShowCompanionHint(false);
      return;
    }

    discoverLastActivityRef.current = Date.now();
    const timer = window.setInterval(() => {
      const idleMs = Date.now() - discoverLastActivityRef.current;
      if (idleMs >= DISCOVER_IDLE_REVEAL_MS) {
        setDiscoverIdleStage("reveal");
      } else if (idleMs >= DISCOVER_IDLE_HINT_MS) {
        setDiscoverIdleStage("hint");
      } else {
        setDiscoverIdleStage("none");
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [showDiscover, quizQuestions, discoverQuestionIdx, isDiscoverQuestionAnswered]);

  // ── Word typing — advance typedCount at 120 ms/word ──────────────────────────

  useEffect(() => {
    if (isReplay) return;
    const timer = setInterval(() => {
      if (isPausedRef.current) return;
      const slideWords = slidesRef.current[currentSlideIdxRef.current]?.split(/\s+/).filter(Boolean) ?? [];
      setTypedCount((prev) => (prev < slideWords.length ? prev + 1 : prev));
    }, WORD_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isReplay]);

  // ── Slide auto-advance — fires when all words of the current slide are typed ──

  useEffect(() => {
    if (isPaused || storyDone) return;
    if (isReplay && (isStoryPanelInteracting || isReplayAutoAdvancePaused)) return;
    const slideWords = slides[currentSlideIdx]?.split(/\s+/).filter(Boolean) ?? [];
    if (slideWords.length === 0 || typedCount < slideWords.length) return;

    const nextIdx = currentSlideIdx + 1;
    if (nextIdx < slides.length) {
      // More slides queued — advance after a breath pause
      const t = setTimeout(
        () => {
          currentSlideIdxRef.current = nextIdx;
          setCurrentSlideIdx(nextIdx);
          if (isReplay) {
            const nextWords = slidesRef.current[nextIdx]?.split(/\s+/).filter(Boolean).length ?? 0;
            setTypedCount(nextWords);
          } else {
            setTypedCount(0);
          }
        },
        isReplay ? REPLAY_SLIDE_ADVANCE_DELAY_MS : SLIDE_ADVANCE_DELAY_MS,
      );
      return () => clearTimeout(t);
    } else if (hasContentRef.current) {
      // Last slide finished — mark story as done
      setStoryDone(true);
    }
  }, [typedCount, slides, currentSlideIdx, isPaused, isReplay, storyDone, isStoryPanelInteracting, isReplayAutoAdvancePaused]);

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
    setShowCompanionHint(false);
    setDiscoverIdleStage("none");
    setIsPaused(true);
    setShowInterruption(true);
    setStoryBookState("INTERRUPTION");
  };

  const handleDismissInterruption = () => {
    setShowInterruption(false);
    setIsPaused(false);
    setStoryBookState("NARRATING");
  };

  const handleSelectChoice = useCallback(
    (choice: { label: string; description: string; story_direction?: string }) => {
      setIsPaused(false);
      setShowInterruption(false);
      setShowChoice(false);
      setStoryBookState("IMAGE_LOADING");

      // Slides accumulate across chapters so the user can swipe back to re-read.
      // Record where the new chapter starts (= current end of the slides array).
      const nextStart = slidesRef.current.length;
      savedLatestSlideIdxRef.current = nextStart; // restore point when swiping back to latest
      const newChapter: ChapterData = { startSlideIdx: nextStart, illustrationUrl: null };
      const newChapters = [...chaptersRef.current, newChapter];
      chaptersRef.current = newChapters;
      const nextChapterIdx = newChapters.length - 1;
      currentChapterIdxRef.current = nextChapterIdx;
      setChapters(newChapters);
      setCurrentChapterIdx(nextChapterIdx);

      // Advance the active slide pointer to the start of the incoming chapter
      currentSlideIdxRef.current = nextStart;
      setCurrentSlideIdx(nextStart);
      setTypedCount(0);
      hasContentRef.current = false;
      setStoryDone(false);
      setShowEndButton(false);
      setDiscoverQuestionIdx(0);
      setShowCompanionHint(false);
      setDiscoverIdleStage("none");
      setRevealAnswerSignal(0);
      // Clear illustration canvas while new chapter loads
      setCurrentIllustrationUrl(null);
      // Clear choices + segment context for the new branch.
      // Quiz questions intentionally NOT reset — they accumulate across chapters.
      setStorySegments([]);
      setStoryChoices(null);
      setCurrentResearchFact(null);
      setTranscriptions([]);
      currentTranscriptionRef.current = "";

      const direction = choice.story_direction || choice.description || choice.label;

      if (isReplay) {
        // ── Replay continuation ──────────────────────────────────────────────
        // No active WS session exists in replay mode. Start a new text-mode
        // session, inject prior story context so the backend treats this as
        // a continuation, then fire STORY_CHOICE once the WS connects.
        const chaptersDone = chaptersRef.current.length - 1; // all but the new one just pushed
        const totalSegments = slidesRef.current.length; // segments accumulated so far
        if (activeStoryRouteId) {
          sendResumeContext(activeStoryRouteId, chaptersDone, totalSegments);
        }
        // Flip to live mode so auto-advance, wand invitation, etc. activate.
        setIsReplaySession(false);
        // Start the session. SessionContext sees it's a resume and will automatically
        // send STORY_CHOICE: {topic} after sending the resume context payload.
        startSession(direction, "text");
      } else {
        // ── Live mode (normal path) ──────────────────────────────────────────
        // Send the story direction so the orchestrator calls generate_story
        // with the original research facts — no re-research needed.
        sendText(`STORY_CHOICE: ${direction}`);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      isReplay,
      activeStoryRouteId,
      currentStoryTopic,
      sendText,
      sendResumeContext,
      startSession,
      setIsReplaySession,
      setStoryBookState,
      setStorySegments,
      setStoryChoices,
      setQuizQuestions,
      setCurrentResearchFact,
      setCurrentIllustrationUrl,
    ],
  );

  const jumpToSlide = useCallback(
    (targetIdx: number) => {
      const clamped = Math.max(0, Math.min(slidesRef.current.length - 1, targetIdx));
      if (clamped === currentSlideIdxRef.current) return;
      if (isReplay) {
        setIsReplayAutoAdvancePaused(true);
      }
      currentSlideIdxRef.current = clamped;
      setCurrentSlideIdx(clamped);
      const words = slidesRef.current[clamped]?.split(/\s+/).filter(Boolean).length ?? 0;
      setTypedCount(words);

      // Sync chapter state when navigating segments
      let nextChapterIdx = 0;
      for (let i = chaptersRef.current.length - 1; i >= 0; i--) {
        if (clamped >= chaptersRef.current[i].startSlideIdx) {
          nextChapterIdx = i;
          break;
        }
      }
      if (nextChapterIdx !== currentChapterIdxRef.current) {
        currentChapterIdxRef.current = nextChapterIdx;
        setCurrentChapterIdx(nextChapterIdx);
        setCurrentIllustrationUrl(chaptersRef.current[nextChapterIdx].illustrationUrl);
        const isLatest = nextChapterIdx === chaptersRef.current.length - 1;
        setIsPaused(!isLatest);
      }
    },
    [isReplay, chapters, setCurrentIllustrationUrl],
  );

  // Jump to a chapter by index — restores that chapter's illustration and
  // pauses auto-advance when viewing a previous chapter (resume on latest).
  const jumpToChapter = useCallback(
    (targetIdx: number) => {
      const clamped = Math.max(0, Math.min(chaptersRef.current.length - 1, targetIdx));
      if (clamped === currentChapterIdxRef.current) return;
      const isLatest = clamped === chaptersRef.current.length - 1;
      if (!isLatest) {
        // Save current slide position so returning to latest restores it
        savedLatestSlideIdxRef.current = currentSlideIdxRef.current;
      }
      const chapter = chaptersRef.current[clamped];
      // Swipe always lands at the chapter's own start segment.
      // Exception: in replay mode when returning to the latest chapter we
      // restore where the user left off (clamped to at least the chapter start).
      const slideTarget = isLatest && isReplay ? Math.max(savedLatestSlideIdxRef.current, chapter.startSlideIdx) : chapter.startSlideIdx;
      jumpToSlide(slideTarget);
    },
    [jumpToSlide, isReplay],
  );

  // Swipe-to-chapter — react-swipeable handles passive listener & scroll conflicts
  const swipeHandlers = useSwipeable({
    onSwipedLeft: () => {
      const curr = currentChapterIdxRef.current;
      if (curr < chaptersRef.current.length - 1) jumpToChapter(curr + 1);
    },
    onSwipedRight: () => {
      const curr = currentChapterIdxRef.current;
      if (curr > 0) jumpToChapter(curr - 1);
    },
    delta: 55,
    preventScrollOnSwipe: true,
    trackTouch: true,
    trackMouse: true,
  });

  // ── Derived ──────────────────────────────────────────────────────────────────

  const ambientTheme: AmbientScene = "forest";
  const overlayActive = showInterruption || showChoice;
  const activeDiscoverHint = showDiscover ? (quizQuestions?.[discoverQuestionIdx]?.hint ?? null) : null;
  const activeDiscoverQuestion = showDiscover ? (quizQuestions?.[discoverQuestionIdx] ?? null) : null;
  const activeDiscoverAnswer = activeDiscoverQuestion ? activeDiscoverQuestion.options[activeDiscoverQuestion.answer_idx] : null;
  // Keep the bubble visible while the innocence animation plays even after
  // isDiscoverQuestionAnswered becomes true (answer was just revealed).
  const shouldShowCompanionBubble =
    companionInnocence || (!!activeDiscoverHint && !isDiscoverQuestionAnswered && (showCompanionHint || discoverIdleStage !== "none"));

  const randomizeHintLead = useCallback(() => {
    setCompanionHintLead((prev) => {
      const pool = COMPANION_HINT_LEADS.filter((p) => p !== prev);
      if (pool.length === 0) return prev;
      return pool[Math.floor(Math.random() * pool.length)];
    });
  }, []);

  useEffect(() => {
    if (shouldShowCompanionBubble && !wasShowingCompanionBubbleRef.current) {
      randomizeHintLead();
    }
    wasShowingCompanionBubbleRef.current = shouldShowCompanionBubble;
  }, [shouldShowCompanionBubble, randomizeHintLead]);

  useEffect(() => {
    if (shouldShowCompanionBubble) {
      setCompanionWaveDone(false);
    } else {
      setCompanionWaveDone(true);
    }
  }, [shouldShowCompanionBubble]);

  const markDiscoverActivity = useCallback(() => {
    discoverLastActivityRef.current = Date.now();
    setShowCompanionHint(false);
    setDiscoverIdleStage("none");
    if (companionHintTimeoutRef.current !== null) {
      window.clearTimeout(companionHintTimeoutRef.current);
      companionHintTimeoutRef.current = null;
    }
  }, []);

  const handleCompanionTap = () => {
    if (!activeDiscoverHint || isDiscoverQuestionAnswered) return;
    discoverLastActivityRef.current = Date.now();
    setDiscoverIdleStage("none");
    randomizeHintLead();
    setShowCompanionHint(true);
    if (companionHintTimeoutRef.current !== null) {
      window.clearTimeout(companionHintTimeoutRef.current);
    }
    companionHintTimeoutRef.current = window.setTimeout(() => {
      setShowCompanionHint(false);
      companionHintTimeoutRef.current = null;
    }, 3800);
  };

  const handleRevealAnswer = () => {
    setRevealAnswerSignal((prev) => prev + 1);
    // Don't call markDiscoverActivity() — keeps the hint bubble open.
    // The bubble closes when the innocence animation ends (onComplete below).
    setCompanionInnocence(true);
  };

  // Smooth progress across all slides + within the current slide
  const slideWords = slides[currentSlideIdx]?.split(/\s+/).filter(Boolean) ?? [];
  const isCurrentSlideTyping = typedCount < slideWords.length;
  const progressPct = slides.length > 0 ? Math.min(100, ((currentSlideIdx + typedCount / Math.max(slideWords.length, 1)) / slides.length) * 100) : 0;

  // Real AI choices when available, generic fallbacks otherwise
  const activeChoices = storyChoices ?? [
    { label: "Something surprising", description: "Take the story somewhere unexpected" },
    { label: "A quiet moment", description: "Slow down and explore the world" },
  ];

  return (
    <div
      {...swipeHandlers}
      style={{
        position: "fixed",
        inset: 0,
        background: "var(--wt-bg-story)",
        overflow: "hidden",
        touchAction: "pan-y",
        userSelect: "none",
        WebkitUserSelect: "none",
      }}
    >
      {/* z1: Full-bleed illustration */}
      <StoryIllustrationLayer
        illustrationUrl={currentIllustrationUrl}
        dimmed={overlayActive}
        indicatorIndex={currentChapterIdx + 1}
        indicatorTotal={chapters.length}
        swipeable={chapters.length > 1}
      />

      {/* z5: Ambient particles */}
      <AmbientParticles theme={ambientTheme} count={30} />

      {/* Orbiting loading dots — shown in illustration area until first segment arrives */}
      <AnimatePresence>
        {slides.length === 0 && !isReplay && (
          <motion.div
            key="crystal"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={{ duration: 0.4 }}
            style={{
              position: "fixed",
              top: "25%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              zIndex: 2,
              pointerEvents: "none",
            }}
          >
            <StoryCrystal />
          </motion.div>
        )}
      </AnimatePresence>

      {/* z20: Companion Mini — 64px top-right, hides during overlays */}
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
        <motion.div
          style={{
            position: "relative",
          }}
        >
          <motion.button
            whileTap={activeDiscoverHint ? { scale: 0.94 } : {}}
            onClick={handleCompanionTap}
            aria-label={activeDiscoverHint ? "Show quiz hint" : "Companion"}
            style={{
              all: "unset",
              cursor: activeDiscoverHint ? "pointer" : "default",
              display: "block",
            }}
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
                      setCompanionWaveDone(true); // return to idle, not hand-wave
                      markDiscoverActivity(); // close the hint bubble
                    }
                  : !companionWaveDone
                    ? () => setCompanionWaveDone(true)
                    : undefined
              }
              style={{ width: 96, height: 96, transform: "scaleX(-1)" }}
            />
          </motion.button>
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
                  {companionInnocence && activeDiscoverAnswer && (
                    <motion.p
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25 }}
                      style={{
                        margin: 0,
                        fontWeight: 600,
                        color: "var(--wt-accent-gold)",
                        fontSize: 13,
                      }}
                    >
                      ✅ {activeDiscoverAnswer}
                    </motion.p>
                  )}
                  {discoverIdleStage === "reveal" && !companionInnocence && (
                    <motion.button
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={(e) => {
                        e.stopPropagation();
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

      {/* z25: Thinking indicator — shown when agent is processing child's speech */}
      <AnimatePresence>
        {isThinking && !isAgentSpeaking && !overlayActive && (
          <motion.div
            key="thinking-pill"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            style={{
              position: "fixed",
              top: "calc(20px + env(safe-area-inset-top))",
              left: 16,
              zIndex: 25,
              pointerEvents: "none",
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "6px 12px",
              borderRadius: "var(--wt-radius-full)",
              background: "rgba(45,53,97,0.75)",
              border: "1px solid rgba(139,159,212,0.3)",
              backdropFilter: "blur(8px)",
            }}
          >
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.2, ease: "easeInOut" }}
                style={{
                  display: "block",
                  width: 5,
                  height: 5,
                  borderRadius: "50%",
                  background: "var(--wt-accent-lavender, #8B9FD4)",
                }}
              />
            ))}
            <span
              style={{
                fontFamily: "var(--wt-font-primary)",
                fontSize: 12,
                color: "var(--wt-text-muted)",
                letterSpacing: "0.04em",
              }}
            >
              Thinking…
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* z10: Story Text Panel — slide-based word typing */}
      <StoryTextPanel
        isWaiting={slides.length === 0 && !isReplay}
        currentSlideText={slides[currentSlideIdx] ?? ""}
        slideIndex={currentSlideIdx}
        totalSlides={slides.length}
        typedCount={typedCount}
        progressPct={progressPct}
        isPaused={isPaused}
        showInterruption={showInterruption}
        showChoice={showChoice}
        canNavigateSegments={(isReplay || storyDone) && slides.length > 1 && !isCurrentSlideTyping}
        canGoPrevSegment={currentSlideIdx > 0}
        canGoNextSegment={currentSlideIdx < slides.length - 1}
        onPrevSegment={() => jumpToSlide(currentSlideIdx - 1)}
        onNextSegment={() => jumpToSlide(currentSlideIdx + 1)}
        disableWordAnimation={isReplay || storyDone}
        onInteractionStart={() => {
          if (isReplay) setIsStoryPanelInteracting(true);
        }}
        onInteractionEnd={() => {
          if (isReplay) setIsStoryPanelInteracting(false);
        }}
      />

      {/* z30: Controls — Discover | Story Complete | Wand */}
      <StoryControlsBar
        onDiscover={() => {
          setDiscoverQuestionIdx(0);
          setShowCompanionHint(false);
          setDiscoverIdleStage("none");
          setRevealAnswerSignal(0);
          setIsDiscoverQuestionAnswered(false);
          discoverLastActivityRef.current = Date.now();
          setShowDiscover(true);
          setIsPaused(true);
          setStoryBookState("RESEARCH");
        }}
        onWand={handleWand}
        showEndButton={showEndButton}
        isReplayMode={isReplay}
        onStoryEnd={() => onStoryEnd(startedAsReplayRef.current)}
        wandInvitation={wandInvitation}
        canUseWand={canUseWand}
      />

      {/* z50: Discover Panel — story recap + real facts + interactive quiz */}
      <AnimatePresence>
        {showDiscover && (
          <DiscoverPanel
            storySegments={storySegments}
            researchFact={currentResearchFact}
            quizQuestions={quizQuestions}
            transcriptions={transcriptions}
            revealAnswerSignal={revealAnswerSignal}
            onUserActivity={markDiscoverActivity}
            onActiveQuestionAnsweredChange={setIsDiscoverQuestionAnswered}
            onQuestionChange={(idx) => {
              setDiscoverQuestionIdx(idx);
              setIsDiscoverQuestionAnswered(false);
              setShowCompanionHint(false);
              setDiscoverIdleStage("none");
              discoverLastActivityRef.current = Date.now();
            }}
            onDismiss={() => {
              markDiscoverActivity();
              setIsDiscoverQuestionAnswered(false);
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
      {/* <AnimatePresence>{imageLoading && <StoryCrystal />}</AnimatePresence> */}
    </div>
  );
}
