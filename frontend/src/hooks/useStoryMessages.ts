/**
 * useStoryMessages — WS message handler for the Living Storybook experience.
 *
 * Extracts the handleMessage switch logic from LivingStorybookScreen so the
 * screen component stays focused on layout / navigation, not protocol routing.
 *
 * Owns internally:
 *  • currentTranscriptionRef — accumulates mid-turn agent speech
 *  • transcriptions / lastTurnTranscription state — flushed per turn_complete
 *
 * Accepts via options:
 *  • All refs and state setters shared with other handlers in the screen
 *  • External deps: isReplay, currentResearchFact, quizQuestions, stopAudio, etc.
 *
 * Returns:
 *  { handleMessage, transcriptions, lastTurnTranscription, clearTranscriptions }
 *  clearTranscriptions() is called by handleSelectChoice on chapter transitions.
 */

import { useCallback, useRef, useState } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type {
  ChapterData,
  QuizQuestion,
  StoryBookSubState,
  StoryChoiceOption,
  WsServerMessage,
} from '../types';
import type { SubscriptionInfo } from '../types/subscription';

// ── Options ──────────────────────────────────────────────────────────────────

export interface StoryMessageOptions {
  // ── Refs (shared with other handlers) ──────────────────────────────────────
  slidesRef: MutableRefObject<string[]>;
  chaptersRef: MutableRefObject<ChapterData[]>;
  currentSlideIdxRef: MutableRefObject<number>;
  currentChapterIdxRef: MutableRefObject<number>;
  hasContentRef: MutableRefObject<boolean>;
  isPausedRef: MutableRefObject<boolean>;
  showInterruptionRef: MutableRefObject<boolean>;
  storyDoneRef: MutableRefObject<boolean>;
  showChapterTransitionTextRef: MutableRefObject<boolean>;
  savedLatestSlideIdxRef: MutableRefObject<number>;

  // ── Slide / chapter state setters ──────────────────────────────────────────
  setSlides: Dispatch<SetStateAction<string[]>>;
  setCurrentSlideIdx: Dispatch<SetStateAction<number>>;
  setCurrentChapterIdx: Dispatch<SetStateAction<number>>;
  setTypedCount: Dispatch<SetStateAction<number>>;
  setChapters: Dispatch<SetStateAction<ChapterData[]>>;
  setIsPaused: Dispatch<SetStateAction<boolean>>;
  setShowInterruption: Dispatch<SetStateAction<boolean>>;
  setShowChoice: Dispatch<SetStateAction<boolean>>;
  setStoryDone: Dispatch<SetStateAction<boolean>>;
  setShowEndButton: Dispatch<SetStateAction<boolean>>;
  setImageLoading: Dispatch<SetStateAction<boolean>>;
  setChapterTransitionText: Dispatch<SetStateAction<string>>;
  setChapterTransitionTypedCount: Dispatch<SetStateAction<number>>;
  setShowChapterTransitionText: Dispatch<SetStateAction<boolean>>;

  // ── AppContext ──────────────────────────────────────────────────────────────
  isReplay: boolean;
  currentResearchFact: string | null;
  quizQuestions: QuizQuestion[] | null;
  setStoryBookState: (state: StoryBookSubState) => void;
  setCurrentResearchFact: (fact: string | null) => void;
  setStorySegments: Dispatch<SetStateAction<string[]>>;
  setStoryChoices: (choices: StoryChoiceOption[] | null) => void;
  setQuizQuestions: (q: QuizQuestion[] | null) => void;
  setActiveStoryRouteId: (id: string) => void;

  // ── Session ─────────────────────────────────────────────────────────────────
  stopAudio: () => void;

  // ── Subscription ────────────────────────────────────────────────────────────
  handleSubscriptionUpdate: (info: SubscriptionInfo) => void;

  // ── Component prop ──────────────────────────────────────────────────────────
  onFirstContent?: () => void;
}

// ── Hook ─────────────────────────────────────────────────────────────────────

export function useStoryMessages(options: StoryMessageOptions) {
  const {
    slidesRef,
    chaptersRef,
    currentSlideIdxRef,
    currentChapterIdxRef,
    hasContentRef,
    isPausedRef,
    showInterruptionRef,
    storyDoneRef,
    showChapterTransitionTextRef,
    savedLatestSlideIdxRef,
    setSlides,
    setCurrentSlideIdx,
    setCurrentChapterIdx,
    setTypedCount,
    setChapters,
    setIsPaused,
    setShowInterruption,
    setShowChoice,
    setStoryDone,
    setShowEndButton,
    setImageLoading,
    setChapterTransitionText,
    setChapterTransitionTypedCount,
    setShowChapterTransitionText,
    isReplay,
    currentResearchFact,
    quizQuestions,
    setStoryBookState,
    setCurrentResearchFact,
    setStorySegments,
    setStoryChoices,
    setQuizQuestions,
    setActiveStoryRouteId,
    stopAudio,
    handleSubscriptionUpdate,
    onFirstContent,
  } = options;

  // ── Internal state owned by this hook ────────────────────────────────────────

  // Accumulated mid-turn agent speech; flushed to transcriptions on turn_complete.
  const currentTranscriptionRef = useRef('');
  // Ref mirror of quizQuestions — avoids stale closure inside handleMessage.
  const quizQuestionsRef = useRef(quizQuestions);
  quizQuestionsRef.current = quizQuestions;

  const [transcriptions, setTranscriptions] = useState<string[]>([]);
  const [lastTurnTranscription, setLastTurnTranscription] = useState('');

  const flushCurrentTranscription = useCallback(() => {
    const captured = currentTranscriptionRef.current.trim();
    if (!captured) return;
    currentTranscriptionRef.current = '';
    setLastTurnTranscription(captured);
    setTranscriptions((prev) => [...prev, captured]);
  }, []);

  /** Called by handleSelectChoice on chapter transitions to wipe transcript state. */
  const clearTranscriptions = useCallback(() => {
    setTranscriptions([]);
    setLastTurnTranscription('');
    currentTranscriptionRef.current = '';
  }, []);

  // ── Message handler ──────────────────────────────────────────────────────────

  const handleMessage = useCallback(
    (msg: WsServerMessage) => {
      switch (msg.type) {
        case 'thinking':
        case 'tool_call':
          // Only show the crystal loader if content hasn't arrived yet.
          // In Chapter 2+, ADK BIDI delivers tool_call ~13 s AFTER the tool
          // completes, so segments are already animating when this fires.
          // Avoid replacing "NARRATING" with "IMAGE_LOADING" mid-animation.
          if (!hasContentRef.current) {
            setImageLoading(true);
            setStoryBookState('IMAGE_LOADING');
          }
          break;

        case 'tool_result':
          setImageLoading(false);
          break;

        case 'transcription': {
          // Accumulate WonderTale's conversational turns for the Discover panel.
          // The main story text comes via accessibility_text (structured side-channel).
          // Transcription is NOT shown in the main panel — it duplicates accessibility_text.
          const text = msg.text?.trim();
          if (!text) break;
          currentTranscriptionRef.current +=
            (currentTranscriptionRef.current ? ' ' : '') + text;
          if (showChapterTransitionTextRef.current) {
            setChapterTransitionText((prev) => `${prev}${prev ? ' ' : ''}${text}`);
          }
          break;
        }

        case 'turn_complete':
          // Flush the accumulated conversational turn into the Discover list.
          flushCurrentTranscription();
          break;

        case 'interrupted':
          // Preserve the partial narration/answer that was already spoken so
          // the interruption overlay can show the most recent spoken context.
          flushCurrentTranscription();
          stopAudio();
          setStoryBookState('NARRATING');
          break;

        case 'illustration': {
          // SessionContext already updates currentIllustrationUrl in AppContext.
          // Also store the URL in the most recently started chapter so swipe
          // navigation can restore the right image when the user browses back.
          const ilUrl = msg.url ?? (msg.data ? `data:image/png;base64,${msg.data}` : null);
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

        case 'accessibility_text': {
          // Each segment becomes a new slide. Words are typed in the interval below.
          const text = msg.text ?? '';
          if (!text) break;
          setShowChapterTransitionText(false);
          setChapterTransitionText('');
          setChapterTransitionTypedCount(0);

          // ── Audio mode: verbal story-choice continuation ──────────────────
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
            setChapterTransitionText('');
            setChapterTransitionTypedCount(0);
            setStorySegments([]);
            setStoryChoices(null);
            setCurrentResearchFact(null);
            clearTranscriptions();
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
            setChapterTransitionText('');
            setChapterTransitionTypedCount(0);
            setStorySegments([]);
            setStoryChoices(null);
            setCurrentResearchFact(null);
            clearTranscriptions();
          }

          if (!hasContentRef.current) onFirstContent?.();
          slidesRef.current = [...slidesRef.current, text];
          setSlides((prev) => [...prev, text]);
          hasContentRef.current = true;
          setStoryBookState('NARRATING');
          setImageLoading(false);
          // Accumulate all segments for the Discover panel.
          setStorySegments((prev) => [...prev, text]);
          // First segment seeds the quick research fact.
          if (!currentResearchFact) {
            setCurrentResearchFact(text);
          }
          break;
        }

        case 'story_choices':
          setStoryChoices(msg.choices);
          break;

        case 'quiz_data':
          // Append new questions from each chapter — use ref to avoid stale closure.
          setQuizQuestions(
            quizQuestionsRef.current
              ? [...quizQuestionsRef.current, ...msg.questions]
              : msg.questions,
          );
          break;

        case 'subscription_info':
          handleSubscriptionUpdate(msg as unknown as SubscriptionInfo);
          break;

        case 'subscription_expired':
          console.warn('[WonderTale] Subscription expired during session');
          break;

        case 'story_id':
          setActiveStoryRouteId(msg.story_id);
          break;

        case 'limit_reached':
          console.warn('[WonderTale] Limit reached:', msg.limit_type, msg.message);
          setImageLoading(false);
          break;

        case 'error':
          console.error('[WonderTale WS Error]', msg.message);
          setImageLoading(false);
          break;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      isReplay,
      currentResearchFact,
      stopAudio,
      setStoryBookState,
      setCurrentResearchFact,
      setStorySegments,
      setStoryChoices,
      setQuizQuestions,
      setActiveStoryRouteId,
      handleSubscriptionUpdate,
      clearTranscriptions,
      flushCurrentTranscription,
      onFirstContent,
    ],
  );

  return {
    handleMessage,
    transcriptions,
    lastTurnTranscription,
    clearTranscriptions,
  };
}
