// screens/story/LivingStorybookScreen.tsx — Spec §5.2 + §6 (Core Experience)
// Layer stack: z1 Illustration → z5 Particles → z10 TextPanel → z12 Progress
//              → z20 Companion → z30 Controls → z40 Interruption → z50 Choice/Discover
//
// Story text is displayed as slides: one accessibility_text segment per slide,
// words typed one-by-one at 120 ms/word, then auto-advance to the next slide.
// Transcription messages are NOT displayed — they duplicate accessibility_text
// and are only routed to the Discover panel for the "WonderTale Said" section.

import { useState, useRef, useEffect, useCallback } from "react";
import { AnimatePresence } from "framer-motion";
import { useSwipeable } from "react-swipeable";
import AmbientParticles from "../../components/AmbientParticles";
import ChoiceOverlay from "../../components/story/ChoiceOverlay";
import CompanionCorner from "../../components/story/CompanionCorner";
import InterruptionOverlay from "../../components/story/InterruptionOverlay";
// import StoryCrystal from "../../components/story/StoryCrystal";
import StoryIllustrationLayer from "../../components/story/StoryIllustrationLayer";
import StoryTextPanel from "../../components/story/StoryTextPanel";
import StoryControlsBar from "../../components/story/StoryControlsBar";
import DiscoverPanel from "../../components/story/DiscoverPanel";
import ThinkingPill from "../../components/story/ThinkingPill";
import { useApp } from "../../context/AppContext";
import { useSession } from "../../context/SessionContext";
import { useSubscription } from "../../context/SubscriptionContext";
import { useAudioCapture } from "../../hooks/useAudioCapture";
import { useDiscoverCompanion } from "../../hooks/useDiscoverCompanion";
import type { AmbientScene, WsServerMessage, QuizProgressEntry } from "../../types";
import type { SubscriptionInfo } from "../../types/subscription";
import { getQuizProgress, saveQuizAnswer } from "../../lib/quizApi";

// How many words to advance per tick, and how many ms between ticks
const WORD_INTERVAL_MS = 120;
// Pause between a slide finishing and the next slide starting (ms)
const SLIDE_ADVANCE_DELAY_MS = 1800;
const REPLAY_SLIDE_ADVANCE_DELAY_MS = 4200;

interface ChapterData {
  startSlideIdx: number;
  illustrationUrl: string | null;
}

interface Props {
  topic: string;
  onStoryEnd: (wasReplay?: boolean) => void;
  onFirstContent?: () => void;
}

export default function LivingStorybookScreen({ onStoryEnd, onFirstContent }: Props) {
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
    setActiveStoryRouteId,
    currentStoryTopic,
    storyIllustrations,
    storyChapters,
  } = useApp();

  const { isConnected, sessionMode, sendText, sendAudio, stopAudio, setMessageHandler, startSession, sendResumeContext, isThinking, isAgentSpeaking } =
    useSession();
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
  // Quiz progress — lives here (not in DiscoverPanel) so it survives panel open/close
  const [quizProgress, setQuizProgress] = useState<Record<number, QuizProgressEntry>>({});
  const {
    setShowCompanionHint,
    discoverIdleStage,
    setDiscoverIdleStage,
    revealAnswerSignal,
    setRevealAnswerSignal,
    companionHintLead,
    setIsDiscoverQuestionAnswered,
    shouldShowCompanionBubble,
    activeDiscoverHint,
    activeDiscoverAnswer,
    markDiscoverActivity,
    handleCompanionTap,
    handleRevealAnswer,
    discoverLastActivityRef,
    companionInnocence,
    setCompanionInnocence,
  } = useDiscoverCompanion({ showDiscover, quizQuestions, discoverQuestionIdx });

  // ── Quiz progress — persists across panel open/close for this session ────────
  useEffect(() => {
    if (!activeStoryRouteId || activeStoryRouteId === "live") return;
    getQuizProgress(activeStoryRouteId).then((entries) => {
      const map: Record<number, QuizProgressEntry> = {};
      for (const e of entries) map[e.question_idx] = e;
      setQuizProgress(map);
    });
  }, [activeStoryRouteId]);

  const handleQuizAnswer = useCallback((questionIdx: number, selectedIdx: number, isCorrect: boolean, revealed: boolean) => {
    setQuizProgress((prev) => ({
      ...prev,
      [questionIdx]: { question_idx: questionIdx, selected_idx: selectedIdx, is_correct: isCorrect, revealed, answered_at: null },
    }));
    if (!activeStoryRouteId || activeStoryRouteId === "live") return;
    saveQuizAnswer(activeStoryRouteId, questionIdx, selectedIdx, isCorrect, revealed);
  }, [activeStoryRouteId]);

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
  const allChaptersDone = chapters.length >= 3;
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
  // If we came from a replay, the context explicitly marks it as isReplaySession.
  const isReplay = isReplaySession;
  // Remember if we started as a replay so we can route back to the library when the story finishes,
  // even after isReplaySession becomes false during a continuation.
  const startedAsReplayRef = useRef(isReplaySession);
  const [storyDone, setStoryDone] = useState(false);
  const [showEndButton, setShowEndButton] = useState(startedAsReplayRef.current);

  // Only show image loading if we aren't already initialized with an illustration and we aren't replaying
  const [_imageLoading, setImageLoading] = useState(!isReplay && !currentIllustrationUrl);
  const [discoverInvitation, setDiscoverInvitation] = useState(false);
  const [wandInvitation, setWandInvitation] = useState(false);
  // Accumulates WonderTale's conversational turns for the Discover panel
  const [transcriptions, setTranscriptions] = useState<string[]>([]);
  const [lastTurnTranscription, setLastTurnTranscription] = useState("");
  // Chapter transition waiting text (between previous chapter and first new segment)
  const [chapterTransitionText, setChapterTransitionText] = useState("");
  const [chapterTransitionTypedCount, setChapterTransitionTypedCount] = useState(0);
  const [showChapterTransitionText, setShowChapterTransitionText] = useState(false);

  const isPausedRef = useRef(false);
  isPausedRef.current = isPaused;
  // Ref mirror for showInterruption — lets the WS message handler detect verbal
  // story-choice continuations without a stale closure.
  const showInterruptionRef = useRef(false);
  showInterruptionRef.current = showInterruption;
  // Ref mirror for storyDone — allows the WS message handler to detect chapter
  // boundary completions without stale closure (storyDone is not in handleMessage deps).
  const storyDoneRef = useRef(false);
  storyDoneRef.current = storyDone;
  const showChapterTransitionTextRef = useRef(false);
  showChapterTransitionTextRef.current = showChapterTransitionText;
  const currentTranscriptionRef = useRef("");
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
    startedAsReplayRef.current = true;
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
    setStoryDone(true);
    setShowEndButton(true);
    setIsReplayAutoAdvancePaused(false);
    setShowChapterTransitionText(false);
    setChapterTransitionText("");
    setChapterTransitionTypedCount(0);
    setLastTurnTranscription("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReplay, storySegments, storyChapters, storyIllustrations]);

  // Refresh/deep-link replay can hydrate illustration/text without WS events.
  // Ensure the crystal loader does not remain stuck waiting for tool_result/illustration messages.
  useEffect(() => {
    if (isReplay && (storySegments.length > 0 || !!currentIllustrationUrl)) {
      setImageLoading(false);
    }
  }, [isReplay, storySegments.length, currentIllustrationUrl]);

  // Prevent accidental page refresh or tab close during a live story session
  useEffect(() => {
    if (isReplaySession) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      // Most modern browsers will show a generic warning dialog.
      e.preventDefault();
      e.returnValue = "";
      return "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isReplaySession]);

  const { startCapture, stopCapture, amplitude: micAmplitude } = useAudioCapture();

  // ── WebSocket message handler ────────────────────────────────────────────────

  const handleMessage = useCallback(
    (msg: WsServerMessage) => {
      switch (msg.type) {
        case "thinking":
        case "tool_call":
          // Only show the crystal loader if content hasn't arrived yet.
          // In Chapter 2+, ADK BIDI delivers tool_call ~13 s AFTER the tool
          // completes, so segments are already animating when this fires.
          // Avoid replacing "NARRATING" with "IMAGE_LOADING" mid-animation.
          if (!hasContentRef.current) {
            setImageLoading(true);
            setStoryBookState("IMAGE_LOADING");
          }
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
          if (showChapterTransitionTextRef.current) {
            setChapterTransitionText((prev) => `${prev}${prev ? " " : ""}${text}`);
          }
          break;
        }

        case "turn_complete":
          // Flush the accumulated conversational turn into the Discover list
          if (currentTranscriptionRef.current) {
            const captured = currentTranscriptionRef.current;
            currentTranscriptionRef.current = "";
            setLastTurnTranscription(captured);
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
          setShowChapterTransitionText(false);
          setChapterTransitionText("");
          setChapterTransitionTypedCount(0);

          // ── Audio mode: verbal story-choice continuation ───────────────────
          // In audio mode, the child may speak their branch choice rather than
          // tapping a card. When this happens handleSelectChoice never fires,
          // so the frontend stays paused inside InterruptionOverlay while the
          // backend calls generate_story and pushes Chapter 2 segments.
          //
          // The ADK BIDI stream also delivers the tool_call/tool_result events
          // ~13 s AFTER the tool completes, so we cannot rely on those to close
          // the overlay. Instead, detect the new chapter here: when the first
          // accessibility_text segment for a new chapter arrives while the
          // InterruptionOverlay is still open, auto-transition to the chapter
          // exactly as handleSelectChoice would — using the current slides length
          // as the boundary (this segment is about to become slides[nextStart]).
          if (!isReplay && isPausedRef.current && showInterruptionRef.current) {
            const nextStart = slidesRef.current.length;
            savedLatestSlideIdxRef.current = nextStart;
            const newChapter: ChapterData = { startSlideIdx: nextStart, illustrationUrl: null };
            const newChapters = [...chaptersRef.current, newChapter];
            chaptersRef.current = newChapters;
            const nextChapterIdx = newChapters.length - 1;
            currentChapterIdxRef.current = nextChapterIdx;
            setChapters(newChapters);
            setCurrentChapterIdx(nextChapterIdx);
            currentSlideIdxRef.current = nextStart;
            setCurrentSlideIdx(nextStart);
            setTypedCount(0);
            hasContentRef.current = false;
            setStoryDone(false);
            setShowEndButton(false);
            setIsPaused(false);
            setShowInterruption(false);
            setShowChoice(false);
            setShowChapterTransitionText(true);
            setChapterTransitionText("");
            setChapterTransitionTypedCount(0);
            setStorySegments([]);
            setStoryChoices(null);
            setCurrentResearchFact(null);
            setTranscriptions([]);
            setLastTurnTranscription("");
            currentTranscriptionRef.current = "";
          } else if (!isReplay && storyDoneRef.current) {
            // Verbal continuation without the InterruptionOverlay (no Wand tap).
            // The model called generate_story in response to the child's spoken choice
            // and new chapter content is arriving. Transition the chapter exactly as
            // handleSelectChoice would, but without closing overlays (already closed).
            const nextStart = slidesRef.current.length;
            savedLatestSlideIdxRef.current = nextStart;
            const newChapter: ChapterData = { startSlideIdx: nextStart, illustrationUrl: null };
            const newChapters = [...chaptersRef.current, newChapter];
            chaptersRef.current = newChapters;
            const nextChapterIdx = newChapters.length - 1;
            currentChapterIdxRef.current = nextChapterIdx;
            setChapters(newChapters);
            setCurrentChapterIdx(nextChapterIdx);
            currentSlideIdxRef.current = nextStart;
            setCurrentSlideIdx(nextStart);
            setTypedCount(0);
            hasContentRef.current = false;
            setStoryDone(false);
            setShowEndButton(false);
            setShowChapterTransitionText(true);
            setChapterTransitionText("");
            setChapterTransitionTypedCount(0);
            setStorySegments([]);
            setStoryChoices(null);
            setCurrentResearchFact(null);
            setTranscriptions([]);
            setLastTurnTranscription("");
            currentTranscriptionRef.current = "";
          }

          if (!hasContentRef.current) onFirstContent?.();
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

        case "story_id":
          // Backend sends the canonical story UUID for a live session
          setActiveStoryRouteId(msg.story_id);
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
    [
      stopAudio,
      setStoryBookState,
      setCurrentResearchFact,
      setStorySegments,
      setStoryChoices,
      setQuizQuestions,
      setCurrentIllustrationUrl,
      currentResearchFact,
      handleSubscriptionUpdate,
    ],
  );

  // ── Register message handler — flush buffered events from transition screen ──

  useEffect(() => {
    setMessageHandler(handleMessage);
    return () => setMessageHandler(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleMessage]);

  // ── Microphone for barge-in ──────────────────────────────────────────────────

  useEffect(() => {
    if (!isConnected || sessionMode !== "audio" || allChaptersDone) return;
    let active = true;
    // bypassVAD: send continuous audio so the Gemini Live BIDI session stays alive
    // during and after story narration (child is quiet while listening).
    // Without this, client-side VAD drops all silence frames → server receives nothing
    // → session becomes unresponsive once the narration turn completes.
    // Echo cancellation suppresses the story playback from re-entering the mic.
    startCapture(
      (chunk) => {
        if (active) sendAudio(chunk);
      },
      { bypassVAD: true },
    ).catch(() => {
      // Microphone unavailable — story continues in listen-only mode
    });
    return () => {
      active = false;
      stopCapture();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected, sessionMode, allChaptersDone]);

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
    if (isReplay) return;
    const timer = setInterval(() => {
      if (isPausedRef.current) return;
      const slideWords = slidesRef.current[currentSlideIdxRef.current]?.split(/\s+/).filter(Boolean) ?? [];
      setTypedCount((prev) => (prev < slideWords.length ? prev + 1 : prev));
    }, WORD_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isReplay]);

  // ── Chapter transition transcription typewriter ─────────────────────────────
  useEffect(() => {
    if (!showChapterTransitionText) return;
    const words = chapterTransitionText.split(/\s+/).filter(Boolean);
    if (words.length === 0 || chapterTransitionTypedCount >= words.length) return;
    const t = setTimeout(() => setChapterTransitionTypedCount((c) => c + 1), 65);
    return () => clearTimeout(t);
  }, [showChapterTransitionText, chapterTransitionText, chapterTransitionTypedCount]);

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
      setShowChapterTransitionText(true);
      setChapterTransitionText("");
      setChapterTransitionTypedCount(0);
      setDiscoverQuestionIdx(0);
      setShowCompanionHint(false);
      setDiscoverIdleStage("none");
      setRevealAnswerSignal(0);
      // Clear choices + segment context for the new branch.
      // Quiz questions intentionally NOT reset — they accumulate across chapters.
      setStorySegments([]);
      setStoryChoices(null);
      setCurrentResearchFact(null);
      setTranscriptions([]);
      setLastTurnTranscription("");
      currentTranscriptionRef.current = "";

      const direction = choice.story_direction || choice.description || choice.label;

      if (isReplay || !isConnected) {
        // ── Replay / reconnect continuation ─────────────────────────────────
        // No active WS session exists (replay mode or live session dropped).
        // Start a new session, inject prior story context so the backend treats
        // this as a continuation, then fire STORY_CHOICE once the WS connects.
        const chaptersDone = chaptersRef.current.length - 1; // all but the new one just pushed
        const totalSegments = slidesRef.current.length; // segments accumulated so far
        if (activeStoryRouteId) {
          sendResumeContext(activeStoryRouteId, chaptersDone, totalSegments);
        }
        // Flip to live mode so auto-advance, wand invitation, etc. activate.
        setIsReplaySession(false);
        // Start the session. SessionContext sees it's a resume and will automatically
        // send STORY_CHOICE: {direction} after sending the resume context payload.
        startSession(direction, sessionMode || "text");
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
  const illustrationDimmed = showChoice;
  const companionOverlayActive = showChoice;
  // Smooth progress across all slides + within the current slide
  const slideWords = slides[currentSlideIdx]?.split(/\s+/).filter(Boolean) ?? [];
  const isCurrentSlideTyping = typedCount < slideWords.length;
  const isChapterTransitionActive = showChapterTransitionText && currentSlideIdx >= slides.length;
  const transitionWords = chapterTransitionText.split(/\s+/).filter(Boolean);
  const panelSlideText = isChapterTransitionActive ? chapterTransitionText : (slides[currentSlideIdx] ?? "");
  const panelTypedCount = isChapterTransitionActive ? chapterTransitionTypedCount : typedCount;
  const progressPct = slides.length > 0 ? Math.min(100, ((currentSlideIdx + typedCount / Math.max(slideWords.length, 1)) / slides.length) * 100) : 0;

  // Real AI choices when available, generic fallbacks otherwise
  const activeChoices = storyChoices ?? [
    { label: "Something surprising", description: "Take the story somewhere unexpected" },
    { label: "A quiet moment", description: "Slow down and explore the world" },
  ];
  const hasQuizQuestions = (quizQuestions?.length ?? 0) > 0;
  const showDiscoverButton = hasQuizQuestions;
  // Mirror Story Complete timing: show wand only after all chapter segments finish.
  const showWandButton = !overlayActive && showEndButton;
  const canShowWand = canUseWand && !allChaptersDone && showWandButton;

  // Invitation pulse should happen for a few seconds when a chapter finishes.
  // Keep it independent from basic Wand visibility.
  const prevInvitationGateRef = useRef(false);
  useEffect(() => {
    // Only pulse Wand when a LIVE chapter finishes; avoid pulsing immediately
    // upon opening a replay where storyDone is true from the start.
    const invitationGate = canShowWand && storyDone && !isReplay;
    if (!invitationGate) {
      prevInvitationGateRef.current = false;
      setWandInvitation(false);
      return;
    }
    const justAppeared = !prevInvitationGateRef.current;
    prevInvitationGateRef.current = true;
    if (!justAppeared) return;
    setWandInvitation(true);
    const t = setTimeout(() => setWandInvitation(false), 2800);
    return () => clearTimeout(t);

    //
  }, [canShowWand, storyDone, isReplay]);

  // Discover gets occasional random invitation pulses (separate from Wand).
  // First pulse happens very quickly when button appears, subsequent pulses stagger.
  const isFirstDiscoverPulseRef = useRef(true);
  useEffect(() => {
    if (!showDiscoverButton || showDiscover || overlayActive) {
      setDiscoverInvitation(false);
      return;
    }
    let inviteHideTimer: ReturnType<typeof setTimeout> | null = null;
    let inviteShowTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const scheduleNext = () => {
      // First pulse happens after 1.2s in replay (gives entrance animation time), or 2-4s in live mode.
      const delayMs = isFirstDiscoverPulseRef.current ? (isReplay ? 1200 : 2000 + Math.random() * 2000) : 15000 + Math.floor(Math.random() * 15000);

      inviteShowTimer = setTimeout(() => {
        if (cancelled) return;
        // Mark first pulse as done ONLY when it actually fires.
        // This survives React 18 StrictMode mount/unmount/remount cycles.
        isFirstDiscoverPulseRef.current = false;

        setDiscoverInvitation(true);
        inviteHideTimer = setTimeout(() => {
          if (cancelled) return;
          setDiscoverInvitation(false);
          scheduleNext();
        }, 4200);

        //
      }, delayMs);
    };

    scheduleNext();
    return () => {
      cancelled = true;
      if (inviteShowTimer) clearTimeout(inviteShowTimer);
      if (inviteHideTimer) clearTimeout(inviteHideTimer);
      setDiscoverInvitation(false);
    };
  }, [showDiscoverButton, showDiscover, overlayActive, isReplay]);

  const validChapters = chapters.filter((ch, i) => ch.illustrationUrl !== null || i === 0);
  const dotIndicatorTotal = validChapters.length;
  let activeDotIndex = 1;
  let validCount = 0;
  for (let i = 0; i <= currentChapterIdx; i++) {
    if (chapters[i].illustrationUrl !== null || i === 0) {
      validCount++;
      activeDotIndex = validCount;
    }
  }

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
        dimmed={illustrationDimmed}
        indicatorIndex={activeDotIndex}
        indicatorTotal={dotIndicatorTotal}
        swipeable={validChapters.length > 1}
      />

      {/* z5: Ambient particles */}
      <AmbientParticles theme={ambientTheme} count={30} />

      {/* Orbiting loading dots — shown in illustration area until first segment arrives */}
      {/* <AnimatePresence>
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
      </AnimatePresence> */}

      {/* z20: Companion Mini — 96px top-right, stays visible during interruption */}
      <CompanionCorner
        overlayActive={companionOverlayActive}
        showDiscover={showDiscover || showInterruption}
        shouldShowCompanionBubble={shouldShowCompanionBubble}
        activeDiscoverHint={activeDiscoverHint}
        activeDiscoverAnswer={activeDiscoverAnswer}
        companionHintLead={companionHintLead}
        discoverIdleStage={discoverIdleStage}
        handleCompanionTap={handleCompanionTap}
        handleRevealAnswer={handleRevealAnswer}
        markDiscoverActivity={markDiscoverActivity}
        companionInnocence={companionInnocence}
        setCompanionInnocence={setCompanionInnocence}
      />

      {/* z25: Thinking indicator — shown when agent is processing child's speech */}
      <ThinkingPill isThinking={isThinking} isAgentSpeaking={isAgentSpeaking} overlayActive={overlayActive} />

      {/* z10: Story Text Panel — slide-based word typing */}
      <StoryTextPanel
        isEmptyWaiting={(slides.length === 0 && !isReplay) || isChapterTransitionActive}
        currentSlideText={panelSlideText}
        slideIndex={currentSlideIdx}
        totalSlides={slides.length}
        typedCount={panelTypedCount}
        progressPct={progressPct}
        isPaused={isPaused}
        showInterruption={showInterruption}
        showChoice={showChoice}
        forceCursorVisible={isChapterTransitionActive}
        canNavigateSegments={(isReplay || storyDone) && !isChapterTransitionActive && slides.length > 1 && !isCurrentSlideTyping}
        canGoPrevSegment={currentSlideIdx > 0}
        canGoNextSegment={currentSlideIdx < slides.length - 1}
        onPrevSegment={() => jumpToSlide(currentSlideIdx - 1)}
        onNextSegment={() => jumpToSlide(currentSlideIdx + 1)}
        disableWordAnimation={isReplay || storyDone || (isChapterTransitionActive && transitionWords.length === 0)}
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
        discoverInvitation={discoverInvitation}
        wandInvitation={wandInvitation}
        showDiscoverButton={showDiscoverButton}
        showWandButton={showWandButton}
        endButtonPrimary={allChaptersDone}
        canUseWand={canUseWand && !allChaptersDone}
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
            quizProgress={quizProgress}
            onQuizAnswer={handleQuizAnswer}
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
        {showInterruption && (
          <InterruptionOverlay
            onDismiss={handleDismissInterruption}
            choices={activeChoices}
            onSelectChoice={handleSelectChoice}
            promptText={lastTurnTranscription}
            micAmplitude={micAmplitude}
          />
        )}
      </AnimatePresence>

      {/* Crystalline loading indicator */}
      {/* <AnimatePresence>{imageLoading && <StoryCrystal />}</AnimatePresence> */}
    </div>
  );
}
