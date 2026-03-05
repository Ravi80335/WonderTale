// hooks/useDiscoverCompanion.ts
//
// Manages all discover-panel idle logic and companion hint-bubble state.
// Consumed by LivingStorybookScreen — results are spread into CompanionCorner props.

import { useState, useRef, useCallback, useEffect } from "react";
import type { QuizQuestion } from "../types";

const DISCOVER_IDLE_HINT_MS = 9000;
const DISCOVER_IDLE_REVEAL_MS = 18000;
export const COMPANION_HINT_LEADS = [
  "Here is a hint:",
  "Try this clue:",
  "A little nudge:",
  "This might help:",
  "Look closely at this:",
];

interface Params {
  showDiscover: boolean;
  quizQuestions: QuizQuestion[] | null;
  discoverQuestionIdx: number;
}

export function useDiscoverCompanion({ showDiscover, quizQuestions, discoverQuestionIdx }: Params) {
  const [showCompanionHint, setShowCompanionHint] = useState(false);
  const [discoverIdleStage, setDiscoverIdleStage] = useState<"none" | "hint" | "reveal">("none");
  const [revealAnswerSignal, setRevealAnswerSignal] = useState(0);
  const [companionHintLead, setCompanionHintLead] = useState(COMPANION_HINT_LEADS[0]);
  const [isDiscoverQuestionAnswered, setIsDiscoverQuestionAnswered] = useState(false);
  const [companionWaveDone, setCompanionWaveDone] = useState(true);
  const [companionInnocence, setCompanionInnocence] = useState(false);

  const companionHintTimeoutRef = useRef<number | null>(null);
  const discoverLastActivityRef = useRef<number>(Date.now());
  const wasShowingCompanionBubbleRef = useRef(false);

  // ── Derived ────────────────────────────────────────────────────────────────

  const activeDiscoverHint = showDiscover ? (quizQuestions?.[discoverQuestionIdx]?.hint ?? null) : null;
  const activeDiscoverQuestion = showDiscover ? (quizQuestions?.[discoverQuestionIdx] ?? null) : null;
  const activeDiscoverAnswer = activeDiscoverQuestion
    ? activeDiscoverQuestion.options[activeDiscoverQuestion.answer_idx]
    : null;

  const shouldShowCompanionBubble =
    companionInnocence ||
    (!!activeDiscoverHint && !isDiscoverQuestionAnswered && (showCompanionHint || discoverIdleStage !== "none"));

  // ── Discover idle timer ────────────────────────────────────────────────────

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

  // ── Companion wave animation synced to bubble visibility ───────────────────

  const randomizeHintLead = useCallback(() => {
    setCompanionHintLead((prev) => {
      const pool = COMPANION_HINT_LEADS.filter((p) => p !== prev);
      return pool.length ? pool[Math.floor(Math.random() * pool.length)] : prev;
    });
  }, []);

  useEffect(() => {
    if (shouldShowCompanionBubble && !wasShowingCompanionBubbleRef.current) {
      randomizeHintLead();
    }
    wasShowingCompanionBubbleRef.current = shouldShowCompanionBubble;
  }, [shouldShowCompanionBubble, randomizeHintLead]);

  useEffect(() => {
    setCompanionWaveDone(!shouldShowCompanionBubble);
  }, [shouldShowCompanionBubble]);

  // ── Cleanup hint timeout on unmount ────────────────────────────────────────

  useEffect(() => {
    return () => {
      if (companionHintTimeoutRef.current !== null) {
        window.clearTimeout(companionHintTimeoutRef.current);
      }
    };
  }, []);

  // ── Handlers ───────────────────────────────────────────────────────────────

  const markDiscoverActivity = useCallback(() => {
    discoverLastActivityRef.current = Date.now();
    setShowCompanionHint(false);
    setDiscoverIdleStage("none");
    if (companionHintTimeoutRef.current !== null) {
      window.clearTimeout(companionHintTimeoutRef.current);
      companionHintTimeoutRef.current = null;
    }
  }, []);

  const handleCompanionTap = useCallback(() => {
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
  }, [activeDiscoverHint, isDiscoverQuestionAnswered, randomizeHintLead]);

  const handleRevealAnswer = useCallback(() => {
    setRevealAnswerSignal((prev) => prev + 1);
    setCompanionInnocence(true);
  }, []);

  return {
    // State
    showCompanionHint,
    setShowCompanionHint,
    discoverIdleStage,
    setDiscoverIdleStage,
    revealAnswerSignal,
    setRevealAnswerSignal,
    companionHintLead,
    isDiscoverQuestionAnswered,
    setIsDiscoverQuestionAnswered,
    companionWaveDone,
    setCompanionWaveDone,
    companionInnocence,
    setCompanionInnocence,
    // Derived
    shouldShowCompanionBubble,
    activeDiscoverHint,
    activeDiscoverAnswer,
    // Handlers
    handleCompanionTap,
    handleRevealAnswer,
    markDiscoverActivity,
    // Ref (for resetting activity when opening discover or changing question)
    discoverLastActivityRef,
  };
}
